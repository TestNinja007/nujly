import { Type, type Static } from '@sinclair/typebox';
import { TimestampSchema, UuidSchema } from './common.js';

/** A colour as #rrggbb. Either case is accepted, and it is stored in lower case. */
const ColorInputSchema = Type.String({ pattern: '^#[0-9a-fA-F]{6}$' });

export const FolderSchema = Type.Object(
  {
    id: UuidSchema,
    name: Type.String(),
    color: Type.String({
      pattern: '^#[0-9a-f]{6}$',
      description:
        'The colour the group\'s cover is drawn in: one of nine, or any other from a hue slider.',
    }),
    alarmCount: Type.Integer(),
    enabledCount: Type.Integer(),
    createdAt: TimestampSchema,
    updatedAt: TimestampSchema,
  }
);
export type Folder = Static<typeof FolderSchema>;

export const FolderListSchema = Type.Object({ items: Type.Array(FolderSchema) });

export const CreateFolderBodySchema = Type.Object(
  {
    name: Type.String({ minLength: 1, maxLength: 60 }),
    // Without one, the group takes the next of the nine that none of the
    // person's groups has (domain/groupColors.ts).
    color: Type.Optional(ColorInputSchema),
  },
  { additionalProperties: false }
);
export type CreateFolderBody = Static<typeof CreateFolderBodySchema>;

/** A new name, a new colour, or both. */
export const UpdateFolderBodySchema = Type.Object(
  {
    name: Type.Optional(Type.String({ minLength: 1, maxLength: 60 })),
    color: Type.Optional(ColorInputSchema),
  },
  { additionalProperties: false, minProperties: 1 }
);
export type UpdateFolderBody = Static<typeof UpdateFolderBodySchema>;

export const DeleteFolderQuerySchema = Type.Object({
  // R-10: deletion is refused without this flag, whatever the folder holds.
  confirm: Type.Optional(Type.Union([Type.Literal('true'), Type.Literal('false')])),
});
export type DeleteFolderQuery = Static<typeof DeleteFolderQuerySchema>;
