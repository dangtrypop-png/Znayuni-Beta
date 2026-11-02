import { BookOpen, Lightbulb, ListOrdered } from "lucide-react";
import { Button } from "@/components/ui/button";

const suggestions = [
  { label: "Объясни проще", icon: Lightbulb, prompt: "Объясни последний разобранный материал проще, понятными словами." },
  { label: "Приведи пример", icon: BookOpen, prompt: "Приведи понятный пример по тому, что мы только что разбирали." },
  { label: "По шагам", icon: ListOrdered, prompt: "Разбери последнее объяснение по шагам, не пропуская промежуточные действия." },
];

export function TutorSuggestions({ disabled, onSend }: { disabled: boolean; onSend: (text: string) => void }) {
  return <div className="tutor-suggestions" role="group" aria-label="Подсказки учителю">
    {suggestions.map(({ label, icon: Icon, prompt }) => <Button
      key={label} variant="bare" size="bare" type="button" className="chip"
      disabled={disabled} onClick={() => onSend(prompt)}
    ><Icon size={15} aria-hidden="true" />{label}</Button>)}
  </div>;
}