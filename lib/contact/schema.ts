import { z } from "zod";

/** Formulaire de contact (11.5). Module pur, partagé par le formulaire et l'action serveur. */
export const CONTACT_TOPICS = [
  "Une œuvre",
  "Une commande",
  "Livraison",
  "Paiement",
  "Rétractation ou retour",
  "Autre question",
] as const;

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Indiquez votre nom.").max(120, "120 caractères au plus."),
  email: z
    .string()
    .trim()
    .toLowerCase()
    .min(1, "Indiquez votre adresse e-mail.")
    .pipe(z.email("Cette adresse e-mail ne semble pas valide.").max(254)),
  phone: z
    .string()
    .trim()
    .max(30, "Ce numéro semble trop long.")
    .transform((v) => v || null),
  topic: z.enum(CONTACT_TOPICS, { error: "Choisissez un sujet." }),
  order_number: z
    .string()
    .trim()
    .toUpperCase()
    .max(20, "Ce numéro de commande semble trop long.")
    .transform((v) => v || null),
  message: z
    .string()
    .trim()
    .min(10, "Votre message est un peu court : 10 caractères au moins.")
    .max(4000, "4 000 caractères au plus."),
});

export type ContactInput = z.input<typeof contactSchema>;
