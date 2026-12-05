import { Document, Image as PdfImg, Page, Text, View } from "@react-pdf/renderer";
import { c, LegalFooter, st, type PdfCompany, type PdfImage } from "./common";

/**
 * Formulaire type de rétractation (annexe de l'article R. 221-1 du Code de la consommation),
 * téléchargeable depuis les CGV (14.5). La rétractation en ligne reste le moyen le plus simple.
 */
export function WithdrawalFormDocument({
  company,
  logo,
  onlineUrl,
}: {
  company: PdfCompany;
  logo: PdfImage | null;
  onlineUrl: string;
}) {
  const line = (label: string) => (
    <View style={{ marginTop: 18 }}>
      <Text>{label}</Text>
      <View style={{ marginTop: 14, borderBottomWidth: 0.5, borderBottomColor: c.border }} />
    </View>
  );
  return (
    <Document title="Formulaire de rétractation" author={company.legalName} language="fr">
      <Page size="A4" style={[st.page, { padding: 48, fontSize: 10.5 }]}>
        {logo && <PdfImg src={logo} style={{ width: 130, marginBottom: 18 }} />}
        <Text style={[st.title, { fontSize: 15 }]}>FORMULAIRE DE RÉTRACTATION</Text>
        <Text style={[st.muted, { marginTop: 6 }]}>
          Complétez et renvoyez ce formulaire uniquement si vous souhaitez vous rétracter du
          contrat. Plus simple : rétractez-vous en ligne sur {onlineUrl} (« Renoncer au contrat ici
          »), vous recevez aussitôt un accusé de réception.
        </Text>

        <View style={[st.box, { marginTop: 20 }]}>
          <Text>À l&apos;attention de :</Text>
          <Text style={[st.bold, { marginTop: 4 }]}>{company.legalName}</Text>
          {company.address && <Text>{company.address}</Text>}
          {company.email && <Text>{company.email}</Text>}
        </View>

        <Text style={{ marginTop: 20 }}>
          Je vous notifie par la présente ma rétractation du contrat portant sur la vente du bien
          ci-dessous :
        </Text>
        {line("Œuvre(s) concernée(s) :")}
        {line("Commandée le / reçue le :")}
        {line("Numéro de commande :")}
        {line("Nom et prénom du consommateur :")}
        {line("Adresse du consommateur :")}
        {line("Signature du consommateur (uniquement en cas de notification sur papier) :")}
        {line("Date :")}

        <LegalFooter company={company} />
      </Page>
    </Document>
  );
}
