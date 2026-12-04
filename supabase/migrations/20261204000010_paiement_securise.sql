-- Art Éclat — paiement présenté comme « sécurisé » avant la commande (décision D34).
-- Le moyen de paiement n'est détaillé qu'au panier et au checkout, où le client choisit entre
-- le virement (disponible) et la carte bancaire ou prépayée (affichée « bientôt disponible »).
-- Idempotent : ne remplace le message d'annonce que s'il a gardé sa valeur d'origine.

update public.settings
set
  data = jsonb_set(
    jsonb_set(
      data,
      '{announcements}',
      coalesce(
        (
          select jsonb_agg(
            case
              when msg = to_jsonb('PAIEMENT PAR VIREMENT SÉCURISÉ — ŒUVRE RÉSERVÉE À VOTRE NOM PENDANT 7 JOURS'::text)
                then to_jsonb('PAIEMENT SÉCURISÉ — ŒUVRE RÉSERVÉE À VOTRE NOM PENDANT 7 JOURS'::text)
              else msg
            end
            order by ord
          )
          from jsonb_array_elements(data -> 'announcements') with ordinality as a(msg, ord)
        ),
        '[]'::jsonb
      )
    ),
    '{shop,show_card_unavailable}',
    'true'::jsonb
  ),
  updated_at = now()
where id = 1;
