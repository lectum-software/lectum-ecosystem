import type { Metadata } from "next";
import { PublicTemplate } from "@/templates/public";

export const metadata: Metadata = {
  title: "Regras do programa de indicações",
  alternates: { canonical: "/indicacoes/regras" },
  robots: { index: false, follow: true },
};

const sections = [
  {
    title: "Quem pode indicar",
    text: "Psicólogos com assinatura mensal Stripe paga, em dia e com renovação ativa podem indicar, inclusive assinantes anteriores ao programa. Contas gratuitas, cortesias e períodos gratuitos iniciais não habilitam indicações.",
  },
  {
    title: "Quem pode receber os 30 dias",
    text: "O benefício é exclusivo para a primeira assinatura paga na Lectum e pode ser utilizado uma única vez por pessoa, com verificação de CPF e CRP. Não é permitido indicar a si mesmo. Uma conta gratuita pode participar ao iniciar sua primeira assinatura.",
  },
  {
    title: "Cadastro, cartão e validação",
    text: "Informe o código e aceite estas regras antes de concluir o checkout. O cartão é confirmado sem cobrança inicial. Os 30 dias gratuitos começam somente após o cadastro completo e a aprovação profissional, automática ou manual. A espera pela validação não consome o período gratuito. Após o vínculo confirmado, o código não pode ser trocado.",
  },
  {
    title: "Renovação e cancelamento",
    text: "Depois dos 30 dias, a assinatura renova mensalmente pelo valor apresentado no checkout. Você pode cancelar a renovação em Minha assinatura. Ao cancelar durante o período gratuito, não há cobrança e o acesso permanece até o fim desse período.",
  },
  {
    title: "Quando a indicação gera um mês",
    text: "Quem indicou recebe um mês de benefício quando a pessoa indicada realiza o primeiro pagamento efetivo após o período gratuito, dentro de 90 dias contados do início desse período. Cadastro, aprovação, fatura de valor zero e tentativa de pagamento não geram o benefício. Cancelar durante o período gratuito não gera benefício ao indicador.",
  },
  {
    title: "Uso dos meses recebidos",
    text: "Os meses recebidos são aplicados consecutivamente, sem limite de indicações qualificadas. Não ficam guardados para escolha de uma data futura. Benefícios já conquistados continuam válidos após o cancelamento e não reativam a renovação paga. Se o acesso já tiver terminado quando o benefício for conquistado, serão concedidos 30 dias a partir desse pagamento.",
  },
  {
    title: "Retorno e indicações pendentes",
    text: "Se a pessoa indicada retornar dentro dos 90 dias, permanece o mesmo vínculo, sem novo período gratuito. Após esse prazo, a indicação é encerrada. Cancelar a assinatura de quem indicou impede novas indicações, mas não invalida vínculos anteriores nem benefícios já conquistados.",
  },
  {
    title: "Privacidade e acompanhamento",
    text: "Quem indicou pode acompanhar o nome e o status da indicação, sem acesso ao CPF, CRP, cartão ou outros dados financeiros da pessoa indicada. Meses cobertos pelo programa aparecem como benefício, não como pagamento realizado. Reembolsos excepcionais não retiram automaticamente benefícios já conquistados.",
  },
];

export default function Page() {
  return (
    <PublicTemplate>
      <main className="min-h-dvh w-full bg-surface">
        <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-12">
          <h1 className="break-words text-2xl font-extrabold leading-tight sm:text-3xl">
            Regras do programa de indicações
          </h1>
          <div className="mt-8 grid gap-7">
            {sections.map((section) => (
              <section key={section.title} className="min-w-0">
                <h2 className="text-lg font-bold">{section.title}</h2>
                <p className="mt-2 text-sm leading-7 text-muted">{section.text}</p>
              </section>
            ))}
          </div>
        </div>
      </main>
    </PublicTemplate>
  );
}
