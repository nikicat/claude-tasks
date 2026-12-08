// Schemas for numbers written as text on the command line and in the environment.

import { z } from 'zod';

// Digits only, since Number() would also take '', '0x10' and '1e3'.
export const DigitsText = z.string().regex(/^\d+$/).transform(Number);
