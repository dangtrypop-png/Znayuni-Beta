import { z } from "zod";
export const chessCoachSchema = z.object({
  moves: z.array(z.string().min(1).max(12)).min(1).max(600),
  ply: z.number().int().min(1).max(600),
  best: z.string().regex(/^[a-h][1-8][a-h][1-8][qrbn]?$/),
  loss: z.number().finite().min(0).max(200000),
  teacher: z.enum(["yuni", "rei"]),
});