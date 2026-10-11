CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  name text NOT NULL DEFAULT '',
  mascot text NOT NULL DEFAULT 'yuni' CHECK (mascot IN ('yuni','rei')),
  explain_style text NOT NULL DEFAULT 'steps' CHECK (explain_style IN ('short','detailed','steps')),
  theme text NOT NULL DEFAULT 'light' CHECK (theme IN ('light','dark')),
  level int NOT NULL DEFAULT 1,
  xp int NOT NULL DEFAULT 0,
  streak_current int NOT NULL DEFAULT 0,
  streak_best int NOT NULL DEFAULT 0,
  last_active_date date,
  selected_topic text,
  solved_count int NOT NULL DEFAULT 0,
  onboarding_done boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own profile select" ON public.profiles FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own profile insert" ON public.profiles FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "own profile update" ON public.profiles FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.studied_topics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic_name text NOT NULL,
  studied_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, topic_name)
);
GRANT SELECT, INSERT, DELETE ON public.studied_topics TO authenticated;
GRANT ALL ON public.studied_topics TO service_role;
ALTER TABLE public.studied_topics ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own topics" ON public.studied_topics FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.exams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  topic_name text NOT NULL,
  mascot text NOT NULL DEFAULT 'yuni',
  score int NOT NULL CHECK (score BETWEEN 2 AND 5),
  correct_count int NOT NULL,
  total_count int NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX exams_user_created_idx ON public.exams (user_id, created_at DESC);
GRANT SELECT, DELETE ON public.exams TO authenticated;
GRANT ALL ON public.exams TO service_role;
ALTER TABLE public.exams ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own exams select" ON public.exams FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "own exams delete" ON public.exams FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.exam_answers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  exam_id uuid NOT NULL REFERENCES public.exams(id) ON DELETE CASCADE,
  question_text text NOT NULL,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  user_answer text,
  correct_answer text NOT NULL,
  is_correct boolean NOT NULL DEFAULT false
);
CREATE INDEX exam_answers_exam_idx ON public.exam_answers (exam_id);
GRANT SELECT ON public.exam_answers TO authenticated;
GRANT ALL ON public.exam_answers TO service_role;
ALTER TABLE public.exam_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own answers select" ON public.exam_answers FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.exams e WHERE e.id = exam_id AND e.user_id = auth.uid()));

CREATE TABLE public.stickers (
  id text PRIMARY KEY,
  name text NOT NULL,
  emoji text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT ''
);
GRANT SELECT ON public.stickers TO authenticated;
GRANT ALL ON public.stickers TO service_role;
ALTER TABLE public.stickers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "stickers readable" ON public.stickers FOR SELECT TO authenticated USING (true);
INSERT INTO public.stickers (id, name, emoji, description) VALUES
 ('first','Первый шаг','👣','Пройди первую тему'),
 ('yuni','Друг Юни','🦉','10 тем с Юни'),
 ('rei','Друг Рэя','🦊','10 тем с Рэем'),
 ('ace','Отличник','🏅','Экзамен без ошибок'),
 ('ace5','Снайпер','🎯','5 экзаменов без ошибок'),
 ('week','Неделя','🔥','Заходи 7 дней подряд'),
 ('ten','Декада','🚀','Заходи 10 дней подряд'),
 ('marathon','Марафон','📚','Пройди 25 тем'),
 ('half','Полпути','⛰️','Достигни 5 уровня'),
 ('legend','Легенда','👑','Достигни 10 уровня');

CREATE TABLE public.user_stickers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  sticker_id text NOT NULL REFERENCES public.stickers(id) ON DELETE CASCADE,
  earned_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, sticker_id)
);
GRANT SELECT, INSERT, DELETE ON public.user_stickers TO authenticated;
GRANT ALL ON public.user_stickers TO service_role;
ALTER TABLE public.user_stickers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own stickers" ON public.user_stickers FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role text NOT NULL CHECK (role IN ('user','assistant')),
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX messages_user_created_idx ON public.messages (user_id, created_at);
GRANT SELECT, INSERT, DELETE ON public.messages TO authenticated;
GRANT ALL ON public.messages TO service_role;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "own messages" ON public.messages FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (user_id) VALUES (NEW.id) ON CONFLICT DO NOTHING;
  RETURN NEW;
END $$;
CREATE TRIGGER on_auth_user_created AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE OR REPLACE FUNCTION public.complete_exam(p_topic text, p_mascot text, p_answers jsonb, p_today date)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  uid uuid := auth.uid();
  prof public.profiles%ROWTYPE;
  v_total int; v_correct int; v_score int; v_xp int; v_new_xp int; v_level int;
  v_streak int; v_best int; v_exam uuid; a jsonb;
  levels int[] := ARRAY[0,100,250,450,700,1000,1350,1750,2200,2700];
BEGIN
  IF uid IS NULL THEN RAISE EXCEPTION 'not authenticated'; END IF;
  SELECT * INTO prof FROM public.profiles WHERE user_id = uid FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'profile missing'; END IF;
  v_total := jsonb_array_length(p_answers);
  IF v_total = 0 THEN RAISE EXCEPTION 'no answers'; END IF;
  SELECT count(*) INTO v_correct FROM jsonb_array_elements(p_answers) x
    WHERE x->>'user_answer' IS NOT DISTINCT FROM x->>'correct_answer';
  v_score := 2 + round(3.0 * v_correct / v_total)::int;
  v_xp := 40 + v_correct * 20;
  v_new_xp := prof.xp + v_xp;
  SELECT count(*) INTO v_level FROM unnest(levels) t WHERE v_new_xp >= t;
  IF prof.last_active_date = p_today THEN v_streak := prof.streak_current;
  ELSIF prof.last_active_date = p_today - 1 THEN v_streak := prof.streak_current + 1;
  ELSE v_streak := 1; END IF;
  v_best := GREATEST(prof.streak_best, v_streak);

  INSERT INTO public.exams (user_id, topic_name, mascot, score, correct_count, total_count)
    VALUES (uid, p_topic, COALESCE(p_mascot,'yuni'), v_score, v_correct, v_total) RETURNING id INTO v_exam;
  FOR a IN SELECT * FROM jsonb_array_elements(p_answers) LOOP
    INSERT INTO public.exam_answers (exam_id, question_text, options, user_answer, correct_answer, is_correct)
    VALUES (v_exam, a->>'question_text', COALESCE(a->'options','[]'::jsonb), a->>'user_answer', a->>'correct_answer',
            (a->>'user_answer') IS NOT DISTINCT FROM (a->>'correct_answer'));
  END LOOP;
  INSERT INTO public.studied_topics (user_id, topic_name) VALUES (uid, p_topic) ON CONFLICT DO NOTHING;
  UPDATE public.profiles SET xp = v_new_xp, level = v_level, streak_current = v_streak, streak_best = v_best,
    last_active_date = p_today, solved_count = solved_count + v_correct, selected_topic = p_topic
    WHERE user_id = uid;
  RETURN jsonb_build_object('exam_id', v_exam, 'score', v_score, 'xp', v_xp, 'correct', v_correct, 'total', v_total,
    'streak', v_streak, 'streak_best', v_best, 'streak_grew', v_streak <> prof.streak_current OR prof.last_active_date IS DISTINCT FROM p_today,
    'level', v_level, 'level_before', prof.level, 'total_xp', v_new_xp);
END $$;
REVOKE ALL ON FUNCTION public.complete_exam(text, text, jsonb, date) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.complete_exam(text, text, jsonb, date) TO authenticated;