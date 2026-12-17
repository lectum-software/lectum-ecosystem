const sections = [
  {
    title: "Quem pode participar",
    text: "Podem indicar outros profissionais os psicólogos com assinatura paga do Plano Profissional ativa, em dia e com renovação ativa. Contas gratuitas, cortesias e períodos gratuitos iniciais não habilitam indicações.",
  },
  {
    title: "Quem pode receber os 30 dias grátis",
    text: "O benefício é exclusivo para quem nunca teve uma assinatura paga na Lectum, seja ao contratar o Plano Profissional durante o cadastro ou ao fazer upgrade de uma conta gratuita. Pode ser utilizado uma única vez por pessoa, com verificação de CPF e CRP. Contas em cortesia não podem utilizar esse benefício. Não é permitido indicar a si mesmo.",
  },
  {
    title: "Cadastro, cartão e validação",
    text: "Se você recebeu um código de indicação, informe-o e aceite estas regras antes de concluir o checkout. O cartão é confirmado sem cobrança inicial. Os 30 dias grátis começam somente após a confirmação do cartão, a conclusão do cadastro e a aprovação do registro profissional (CRP), automática ou manual. A espera pela validação não consome o período gratuito. Após a confirmação do vínculo de indicação no checkout, o código não pode ser trocado.",
  },
  {
    title: "Renovação e cancelamento",
    text: "Depois dos 30 dias grátis, a assinatura é cobrada mensalmente pelo valor apresentado no checkout. A renovação pode ser cancelada a qualquer momento em Minha assinatura. Se o profissional indicado cancelar durante o período gratuito, o acesso permanece até o fim desse período e a primeira mensalidade não será cobrada. Sem o primeiro pagamento confirmado, quem indicou não recebe o benefício, ressalvada a possibilidade de retorno descrita abaixo.",
  },
  {
    title: "Quando a indicação gera um mês grátis para quem indicou",
    text: "Quem indicou recebe um mês grátis quando o profissional indicado completa os 30 dias gratuitos e tem seu primeiro pagamento confirmado, até 60 dias após o fim do período grátis. Isso corresponde a 90 dias contados do início do período gratuito. Cadastro, aprovação, fatura de valor zero e tentativa de pagamento não geram o benefício. Cancelar durante o período gratuito, sem realizar o primeiro pagamento, também não gera benefício para quem indicou.",
  },
  {
    title: "Retorno e indicações pendentes",
    text: "Se o profissional indicado cancelar durante o período grátis e depois voltar a assinar, o vínculo de indicação será mantido, sem um novo período gratuito. Para gerar o benefício de quem indicou, o primeiro pagamento precisa ser confirmado até 60 dias após o fim dos 30 dias grátis. Após esse prazo, a indicação é encerrada. Se quem indicou cancelar sua própria assinatura, não poderá fazer novas indicações, mas os vínculos anteriores e os benefícios já conquistados serão preservados.",
  },
  {
    title: "Uso dos meses recebidos",
    text: "Os meses recebidos são aplicados automaticamente nos próximos ciclos mensais elegíveis de quem indicou, um crédito por ciclo, sem sobreposição. Se a cobrança de um ciclo já tiver sido iniciada, o benefício será aplicado em um ciclo seguinte. Não há limite de indicações qualificadas: cada uma gera um crédito de um mês. Por exemplo, dois créditos liberados cobrem dois ciclos mensais consecutivos, e não o mesmo mês. A duração acompanha o ciclo mensal da assinatura, que pode variar conforme o calendário. Os créditos não ficam guardados para escolher uma data futura. Benefícios já conquistados continuam válidos após o cancelamento e não reativam a renovação paga. Se o acesso já tiver terminado quando o benefício for conquistado, serão concedidos 30 dias a partir da confirmação do pagamento do indicado.",
  },
  {
    title: "Privacidade e acompanhamento",
    text: "Quem indicou pode acompanhar o nome e a situação de cada indicação pelo programa, sem acesso ao CPF, CRP, cartão ou outros dados financeiros da pessoa indicada. Meses cobertos pelo programa aparecem como benefício, não como pagamento realizado. Reembolsos excepcionais não retiram automaticamente benefícios já conquistados.",
  },
];

export const ReferralRulesContent = () => (
  <div className="grid gap-7">
    {sections.map((section) => (
      <section key={section.title} className="min-w-0">
        <h2 className="text-lg font-bold">{section.title}</h2>
        <p className="mt-2 text-sm leading-7 text-foreground">{section.text}</p>
      </section>
    ))}
  </div>
);
