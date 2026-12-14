import { z } from 'zod';

export const sessionIdSchema = z
  .string()
  .regex(/^[A-Za-z0-9_-]{16,64}$/, 'ID de sesión inválido.');

const amountSchema = z
  .number({ invalid_type_error: 'El importe sugerido debe ser un número.' })
  .finite()
  .positive('El importe debe ser mayor a 0.')
  .max(1_000_000_000, 'El importe es demasiado grande.')
  .multipleOf(0.01, 'El importe admite hasta 2 decimales.');

export const createSessionSchema = z.object({
  name: z.string().trim().min(3, 'El nombre del evento debe tener al menos 3 caracteres.').max(80),
  adminName: z.string().trim().min(2, 'Escribí tu nombre.').max(60).optional(),
  maxParticipants: z
    .number({ invalid_type_error: 'La cantidad de participantes debe ser un número.' })
    .int()
    .min(4, 'El mínimo es 4 participantes (vos incluido).')
    .max(100, 'El máximo es 100 participantes.')
    .refine((value) => value % 2 === 0, 'La capacidad debe ser un número par.'),
  suggestedAmount: amountSchema,
  currency: z
    .string()
    .trim()
    .length(3, 'La moneda debe tener 3 letras (ej: ARS).')
    .regex(/^[A-Za-z]{3}$/, 'La moneda debe tener 3 letras.')
    .transform((v) => v.toUpperCase())
    .default('ARS'),
  eventDate: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'La fecha debe estar en formato AAAA-MM-DD.')
    .refine((v) => !Number.isNaN(new Date(`${v}T12:00:00Z`).getTime()), 'Fecha inválida.')
    .optional()
    .nullable(),
});

export const updateSessionSchema = z
  .object({
    maxParticipants: z
      .number({ invalid_type_error: 'La cantidad de participantes debe ser un número.' })
      .int('La cantidad de participantes debe ser un número entero.')
      .min(4, 'El mínimo es 4 participantes (vos incluido).')
      .max(100, 'El máximo es 100 participantes.')
      .refine((value) => value % 2 === 0, 'La capacidad debe ser un número par.')
      .optional(),
    suggestedAmount: amountSchema.optional(),
  })
  .strict()
  .refine(
    (v) => v.maxParticipants !== undefined || v.suggestedAmount !== undefined,
    'No hay cambios para guardar.',
  );

export const joinSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, 'Escribí tu nombre (al menos 2 caracteres).')
    .max(60, 'El nombre es demasiado largo.'),
});

// SEGURIDAD: los links se validan con new URL() y SOLO se acepta https://.
// Así evitamos javascript:, data: y esquemas raros en los href del cliente.
// Si el usuario escribe "www.tienda.com" (sin esquema) lo completamos con https://.
const httpsLink = z
  .string()
  .trim()
  .max(500, 'El link es demasiado largo.')
  .transform((value) => {
    if (!value) return value;
    return /^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`;
  })
  .refine((value) => {
    if (!value) return true;
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'El link debe ser una URL válida que empiece con https://');

export const wishlistSchema = z.object({
  items: z
    .array(
      z.object({
        text: z.string().trim().min(1, 'Escribí qué querés recibir.').max(120, 'Máximo 120 caracteres por ítem.'),
        url: httpsLink.optional(),
      }),
    )
    .max(5, 'Podés cargar hasta 5 ítems.'),
});

export async function parseBody(request: Request): Promise<unknown> {
  const raw = await request.text().catch(() => '');
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}
