import { z } from 'zod';

/** The `:id` route parameter, shared by every feature. */
export const idParamSchema = z.object({ id: z.string().min(1) });
