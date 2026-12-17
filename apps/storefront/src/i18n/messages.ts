/**
 * UI copy for the storefront shell, catalog and auth screens.
 *
 * English is the primary locale and PT-BR the second, per the portfolio
 * rules. The `Messages` type is derived from the English dictionary and
 * the PT-BR dictionary must satisfy it, so a missing translation is a
 * type error instead of a blank string at runtime. No i18n library: two
 * locales and a typed dictionary cover this store without extra weight.
 */

export type Locale = "en" | "pt-BR";

const en = {
  app: {
    tagline: "Demo store for test automation",
    footerNote: "QA Automation Portfolio",
    skipToContent: "Skip to content",
    language: "Language",
    cart: "Cart",
  },
  titles: {
    home: "QA Store — Testable E-commerce",
    login: "Sign in — QA Store",
    register: "Create account — QA Store",
    forgotPassword: "Forgot your password — QA Store",
    resetPassword: "Set a new password — QA Store",
    account: "My account — QA Store",
    catalog: "Catalog — QA Store",
    product: "Product — QA Store",
    cart: "Cart — QA Store",
    notFound: "Page not found — QA Store",
  },
  header: {
    mainNav: "Main",
    catalog: "Catalog",
    signIn: "Sign in",
    createAccount: "Create account",
    signOut: "Sign out",
    signingOut: "Signing out…",
    myAccount: "My account",
    accountLinkLabel: (name: string) => `My account: ${name}`,
    checkingSession: "Checking session…",
    sessionUnavailable: "Session unavailable",
    retrySession: "Retry",
    signOutError: "We could not sign you out. Check your connection and try again.",
  },
  home: {
    heading: "Featured products",
    intro:
      "A testable demo store: browse the full catalog with search, filters, sorting and pagination, in English or Portuguese, light or dark.",
    browseCatalog: "Browse the catalog",
    empty: "No featured products right now.",
    loading: "Loading products…",
    errorTitle: "We could not load the featured products",
    errorText: "The server answered with an error. Try again in a moment.",
    retry: "Try again",
    sourceApi: "Catalog loaded from the API",
    sourceDemo: "API unavailable: showing the demo catalog",
  },
  catalog: {
    heading: "Product catalog",
    intro:
      "Search, filter and sort the whole catalog. Every state lives in the URL, so it can be shared and tested directly.",
    filtersLabel: "Catalog filters",
    searchLabel: "Search products",
    searchPlaceholder: "Search by name or category",
    searchSubmit: "Search",
    categoryLabel: "Category",
    allCategories: "All categories",
    sortLabel: "Sort by",
    sortRelevance: "Relevance",
    sortNameAsc: "Name: A to Z",
    sortNameDesc: "Name: Z to A",
    sortPriceAsc: "Price: low to high",
    sortPriceDesc: "Price: high to low",
    sortRatingDesc: "Highest rated",
    minPriceLabel: "Min price (USD)",
    maxPriceLabel: "Max price (USD)",
    pricePlaceholder: "Any",
    priceInvalid: "Enter a price up to 100,000, like 60 or 60.50.",
    priceRangeInvalid: "The minimum price must not exceed the maximum price.",
    clearFilters: "Clear filters",
    results: (count: number) => (count === 1 ? "1 product" : `${count} products`),
    showing: (from: number, to: number, total: number) =>
      `Showing ${from}–${to} of ${total} products`,
    loading: "Loading products…",
    emptyTitle: "No products match your filters",
    emptyText: "Try a different search term or clear the filters to see the whole catalog.",
    emptyCatalogTitle: "The catalog is empty",
    emptyCatalogText: "There are no products to show right now.",
    errorTitle: "We could not load the catalog",
    errorText: "The server answered with an error, so these results may be out of date. Try again.",
    retry: "Try again",
    demoNotice:
      "The API could not be reached, so you are seeing the demo catalog. Search and filters still work; retry to load live data.",
    paginationLabel: "Catalog pages",
    previousPage: "Previous",
    nextPage: "Next",
    pageLabel: (page: number) => `Page ${page}`,
  },
  validation: {
    nameRequired: "Enter your name.",
    nameTooLong: "Name must be 100 characters or fewer.",
    emailRequired: "Enter your email.",
    emailInvalid: "Enter a valid email address.",
    passwordRequired: "Enter your password.",
    passwordTooShort: "Password must be at least 8 characters.",
    passwordTooLong: "Password must be 128 characters or fewer.",
  },
  auth: {
    name: "Name",
    email: "Email",
    password: "Password",
    newPassword: "New password",
    showPassword: "Show",
    hidePassword: "Hide",
    showPasswordLabel: "Show password",
    hidePasswordLabel: "Hide password",
    passwordHint: "At least 8 characters. No symbol or uppercase rules.",
    emailPlaceholder: "you@example.com",
    namePlaceholder: "Your full name",
    unavailable:
      "We could not reach the server, so nothing was confirmed. Check that the API is running and try again.",
    genericError: "Something went wrong. Check your details and try again.",
  },
  login: {
    title: "Sign in",
    subtitle: "Welcome back. Sign in to continue shopping.",
    rememberMe: "Remember me for 30 days",
    submit: "Sign in",
    forgotPassword: "Forgot your password?",
    noAccount: "New to QA Store?",
    createAccount: "Create an account",
    invalidCredentials: "Invalid email or password.",
    locked: (wait: string) => `Too many failed attempts. Please wait ${wait} before trying again.`,
    signInToContinue: "Sign in to continue to the page you asked for.",
    resetSuccess: "Your password has been reset. Sign in with the new password.",
  },
  register: {
    title: "Create account",
    subtitle: "Create your account and start shopping right away — no email confirmation needed.",
    submit: "Create account",
    haveAccount: "Already have an account?",
    signIn: "Sign in",
    emailTaken: "An account with this email already exists. Try signing in instead.",
  },
  forgotPassword: {
    title: "Forgot your password?",
    subtitle: "Enter your account email and we will create a password reset token.",
    submit: "Continue",
    backToSignIn: "Back to sign in",
    changeEmail: "Use a different email",
    // Honest copy: this slice has no email delivery, so the screen never
    // claims a link was sent. The message is identical whether or not the
    // email is registered, mirroring the API's anti-enumeration answer.
    sentTitle: "Request received",
    sent: "If an account exists for this email, a password reset token has been created. Email delivery is not available in this demo yet, so in local development the token is retrieved through the test API.",
  },
  resetPassword: {
    title: "Set a new password",
    subtitle: "Choose a new password for your account. Existing sessions will be signed out.",
    submit: "Reset password",
    invalidToken:
      "This password reset link is invalid or has expired. Request a new one and try again.",
    missingToken:
      "This page needs a password reset token in the link. Request a new reset link to continue.",
    requestNew: "Request a new reset link",
    backToSignIn: "Back to sign in",
  },
  account: {
    title: "My account",
    subtitle: "Your account details.",
    name: "Name",
    email: "Email",
    memberSince: "Member since",
    continueShopping: "Continue shopping",
    loading: "Checking your session…",
    unavailableTitle: "We could not check your session",
    unavailable:
      "The server did not answer, so we cannot confirm whether you are signed in. Check that the API is running and try again.",
    retry: "Try again",
  },
  product: {
    breadcrumbLabel: "Breadcrumb",
    home: "Home",
    catalog: "Catalog",
    rating: "Rating",
    inStock: "In stock",
    lowStock: "Low stock",
    outOfStock: "Out of stock",
    unitsAvailable: (stock: number) => `${stock} units available`,
    onlyLeft: (stock: number) => (stock === 1 ? "Only 1 unit left" : `Only ${stock} units left`),
    unavailableText: "This product is currently unavailable.",
    addToCart: "Add to cart",
    added: (quantity: number, name: string) =>
      quantity === 1
        ? `Added 1 × ${name} to the cart.`
        : `Added ${quantity} × ${name} to the cart.`,
    loading: "Loading product…",
    notFoundTitle: "Product not found",
    notFoundText: "This product does not exist or is no longer sold in this store.",
    backToCatalog: "Back to the catalog",
    errorTitle: "We could not load this product",
    errorText: "The server answered with an error. Try again in a moment.",
    retry: "Try again",
    demoNotice:
      "The API could not be reached, so you are seeing the demo catalog. Retry to load live data.",
    sourceApi: "Product loaded from the API",
    sourceDemo: "API unavailable: showing the demo catalog",
  },
  cart: {
    title: "Your cart",
    subtitle: "Review your items. Prices and stock are always the current ones.",
    emptyTitle: "Your cart is empty",
    emptyText: "Browse the catalog and add something you like.",
    browseCatalog: "Browse the catalog",
    quantityLabel: (name: string) => `Quantity: ${name}`,
    remove: "Remove",
    removeLabel: (name: string) => `Remove ${name} from the cart`,
    unavailable: "Unavailable",
    outOfStockText: "Out of stock — remove it or keep it for later; it is not charged.",
    insufficientText: (stock: number) => `Only ${stock} in stock — lower the quantity to continue.`,
    notFoundText: "This product is no longer sold — it is not charged.",
    unknownProduct: "Unavailable product",
    each: "each",
    lineTotal: "Line total",
    subtotal: "Subtotal",
    shippingNote: "Shipping is calculated at checkout.",
    unavailableWarning: (count: number) =>
      count === 1
        ? "1 item is unavailable and is not included in the subtotal."
        : `${count} items are unavailable and are not included in the subtotal.`,
    checkout: "Go to checkout",
    signInToCheckout: "Sign in to check out",
    guestNote:
      "You are shopping as a guest. Your cart is saved in this browser and merges into your account cart when you sign in.",
    accountNote: "This cart is saved to your account.",
    checkoutNextSlice: "Checkout opens in the next slice of this demo store.",
    loading: "Loading your cart…",
    errorTitle: "We could not sync your cart",
    errorText: "Your items are safe in this browser. Check that the API is running and try again.",
    retry: "Try again",
    operationError: "That change could not be saved. Check your connection and try again.",
    addError: "We could not add this item. Check your connection and try again.",
    items: (count: number) => (count === 1 ? "1 item" : `${count} items`),
  },
  notFound: {
    title: "Page not found",
    text: "The page you asked for does not exist in this store.",
    backHome: "Back to the store",
  },
};

export type Messages = typeof en;

const ptBR: Messages = {
  app: {
    tagline: "Loja de demonstração para automação de testes",
    footerNote: "Portfólio de automação de QA",
    skipToContent: "Pular para o conteúdo",
    language: "Idioma",
    cart: "Carrinho",
  },
  titles: {
    home: "QA Store — E-commerce testável",
    login: "Entrar — QA Store",
    register: "Criar conta — QA Store",
    forgotPassword: "Esqueci minha senha — QA Store",
    resetPassword: "Definir nova senha — QA Store",
    account: "Minha conta — QA Store",
    catalog: "Catálogo — QA Store",
    product: "Produto — QA Store",
    cart: "Carrinho — QA Store",
    notFound: "Página não encontrada — QA Store",
  },
  header: {
    mainNav: "Principal",
    catalog: "Catálogo",
    signIn: "Entrar",
    createAccount: "Criar conta",
    signOut: "Sair",
    signingOut: "Saindo…",
    myAccount: "Minha conta",
    accountLinkLabel: (name: string) => `Minha conta: ${name}`,
    checkingSession: "Verificando sessão…",
    sessionUnavailable: "Sessão indisponível",
    retrySession: "Tentar de novo",
    signOutError: "Não foi possível sair. Verifique sua conexão e tente de novo.",
  },
  home: {
    heading: "Produtos em destaque",
    intro:
      "Uma loja de demonstração testável: navegue pelo catálogo completo com busca, filtros, ordenação e paginação, em inglês ou português, claro ou escuro.",
    browseCatalog: "Ver o catálogo",
    empty: "Nenhum produto em destaque no momento.",
    loading: "Carregando produtos…",
    errorTitle: "Não foi possível carregar os produtos em destaque",
    errorText: "O servidor respondeu com um erro. Tente de novo em instantes.",
    retry: "Tentar de novo",
    sourceApi: "Catálogo carregado da API",
    sourceDemo: "API indisponível: exibindo catálogo de demonstração",
  },
  catalog: {
    heading: "Catálogo de produtos",
    intro:
      "Busque, filtre e ordene o catálogo inteiro. Cada estado fica na URL, então pode ser compartilhado e testado diretamente.",
    filtersLabel: "Filtros do catálogo",
    searchLabel: "Buscar produtos",
    searchPlaceholder: "Buscar por nome ou categoria",
    searchSubmit: "Buscar",
    categoryLabel: "Categoria",
    allCategories: "Todas as categorias",
    sortLabel: "Ordenar por",
    sortRelevance: "Relevância",
    sortNameAsc: "Nome: A a Z",
    sortNameDesc: "Nome: Z a A",
    sortPriceAsc: "Preço: menor para maior",
    sortPriceDesc: "Preço: maior para menor",
    sortRatingDesc: "Melhor avaliação",
    minPriceLabel: "Preço mínimo (USD)",
    maxPriceLabel: "Preço máximo (USD)",
    pricePlaceholder: "Qualquer",
    priceInvalid: "Informe um preço de até 100.000, como 60 ou 60,50.",
    priceRangeInvalid: "O preço mínimo não pode ser maior que o preço máximo.",
    clearFilters: "Limpar filtros",
    results: (count: number) => (count === 1 ? "1 produto" : `${count} produtos`),
    showing: (from: number, to: number, total: number) =>
      `Mostrando ${from}–${to} de ${total} produtos`,
    loading: "Carregando produtos…",
    emptyTitle: "Nenhum produto corresponde aos filtros",
    emptyText: "Tente outro termo de busca ou limpe os filtros para ver o catálogo inteiro.",
    emptyCatalogTitle: "O catálogo está vazio",
    emptyCatalogText: "Não há produtos para mostrar no momento.",
    errorTitle: "Não foi possível carregar o catálogo",
    errorText:
      "O servidor respondeu com um erro, então estes resultados podem estar desatualizados. Tente de novo.",
    retry: "Tentar de novo",
    demoNotice:
      "Não foi possível falar com a API, então você está vendo o catálogo de demonstração. Busca e filtros continuam funcionando; tente de novo para carregar os dados reais.",
    paginationLabel: "Páginas do catálogo",
    previousPage: "Anterior",
    nextPage: "Próxima",
    pageLabel: (page: number) => `Página ${page}`,
  },
  validation: {
    nameRequired: "Informe seu nome.",
    nameTooLong: "O nome deve ter no máximo 100 caracteres.",
    emailRequired: "Informe seu e-mail.",
    emailInvalid: "Informe um e-mail válido.",
    passwordRequired: "Informe sua senha.",
    passwordTooShort: "A senha deve ter pelo menos 8 caracteres.",
    passwordTooLong: "A senha deve ter no máximo 128 caracteres.",
  },
  auth: {
    name: "Nome",
    email: "E-mail",
    password: "Senha",
    newPassword: "Nova senha",
    showPassword: "Mostrar",
    hidePassword: "Ocultar",
    showPasswordLabel: "Mostrar senha",
    hidePasswordLabel: "Ocultar senha",
    passwordHint: "Pelo menos 8 caracteres. Sem exigência de símbolo ou maiúscula.",
    emailPlaceholder: "voce@exemplo.com",
    namePlaceholder: "Seu nome completo",
    unavailable:
      "Não conseguimos falar com o servidor, então nada foi confirmado. Verifique se a API está rodando e tente de novo.",
    genericError: "Algo deu errado. Confira seus dados e tente de novo.",
  },
  login: {
    title: "Entrar",
    subtitle: "Que bom te ver de volta. Entre para continuar comprando.",
    rememberMe: "Lembrar de mim por 30 dias",
    submit: "Entrar",
    forgotPassword: "Esqueceu sua senha?",
    noAccount: "Novo na QA Store?",
    createAccount: "Criar uma conta",
    invalidCredentials: "E-mail ou senha inválidos.",
    locked: (wait: string) => `Tentativas demais. Aguarde ${wait} antes de tentar de novo.`,
    signInToContinue: "Entre para continuar para a página que você pediu.",
    resetSuccess: "Sua senha foi redefinida. Entre com a nova senha.",
  },
  register: {
    title: "Criar conta",
    subtitle: "Crie sua conta e já comece a comprar — sem confirmação por e-mail.",
    submit: "Criar conta",
    haveAccount: "Já tem uma conta?",
    signIn: "Entrar",
    emailTaken: "Já existe uma conta com este e-mail. Tente entrar em vez disso.",
  },
  forgotPassword: {
    title: "Esqueceu sua senha?",
    subtitle: "Informe o e-mail da sua conta e criaremos um token de recuperação de senha.",
    submit: "Continuar",
    backToSignIn: "Voltar para entrar",
    changeEmail: "Usar outro e-mail",
    sentTitle: "Pedido recebido",
    sent: "Se existir uma conta com este e-mail, um token de recuperação de senha foi criado. A entrega por e-mail ainda não existe nesta demo, então no desenvolvimento local o token é obtido pela API de teste.",
  },
  resetPassword: {
    title: "Definir nova senha",
    subtitle: "Escolha uma nova senha para sua conta. As sessões existentes serão encerradas.",
    submit: "Redefinir senha",
    invalidToken: "Este link de recuperação é inválido ou expirou. Peça um novo e tente de novo.",
    missingToken:
      "Esta página precisa de um token de recuperação no link. Peça um novo link para continuar.",
    requestNew: "Pedir um novo link de recuperação",
    backToSignIn: "Voltar para entrar",
  },
  account: {
    title: "Minha conta",
    subtitle: "Dados da sua conta.",
    name: "Nome",
    email: "E-mail",
    memberSince: "Conta criada em",
    continueShopping: "Continuar comprando",
    loading: "Verificando sua sessão…",
    unavailableTitle: "Não foi possível verificar sua sessão",
    unavailable:
      "O servidor não respondeu, então não dá para confirmar se você está logado. Verifique se a API está rodando e tente de novo.",
    retry: "Tentar de novo",
  },
  product: {
    breadcrumbLabel: "Você está aqui",
    home: "Início",
    catalog: "Catálogo",
    rating: "Avaliação",
    inStock: "Em estoque",
    lowStock: "Últimas unidades",
    outOfStock: "Esgotado",
    unitsAvailable: (stock: number) => `${stock} unidades disponíveis`,
    onlyLeft: (stock: number) =>
      stock === 1 ? "Resta apenas 1 unidade" : `Restam apenas ${stock} unidades`,
    unavailableText: "Este produto está indisponível no momento.",
    addToCart: "Adicionar ao carrinho",
    added: (quantity: number, name: string) =>
      quantity === 1
        ? `Adicionado 1 × ${name} ao carrinho.`
        : `Adicionados ${quantity} × ${name} ao carrinho.`,
    loading: "Carregando produto…",
    notFoundTitle: "Produto não encontrado",
    notFoundText: "Este produto não existe ou não é mais vendido nesta loja.",
    backToCatalog: "Voltar ao catálogo",
    errorTitle: "Não foi possível carregar este produto",
    errorText: "O servidor respondeu com um erro. Tente de novo em instantes.",
    retry: "Tentar de novo",
    demoNotice:
      "Não foi possível falar com a API, então você está vendo o catálogo de demonstração. Tente de novo para carregar os dados reais.",
    sourceApi: "Produto carregado da API",
    sourceDemo: "API indisponível: exibindo catálogo de demonstração",
  },
  cart: {
    title: "Seu carrinho",
    subtitle: "Confira seus itens. Preços e estoque são sempre os atuais.",
    emptyTitle: "Seu carrinho está vazio",
    emptyText: "Navegue pelo catálogo e adicione algo que você goste.",
    browseCatalog: "Ver o catálogo",
    quantityLabel: (name: string) => `Quantidade: ${name}`,
    remove: "Remover",
    removeLabel: (name: string) => `Remover ${name} do carrinho`,
    unavailable: "Indisponível",
    outOfStockText: "Esgotado — remova ou deixe para depois; ele não é cobrado.",
    insufficientText: (stock: number) =>
      `Só restam ${stock} em estoque — diminua a quantidade para continuar.`,
    notFoundText: "Este produto não é mais vendido — ele não é cobrado.",
    unknownProduct: "Produto indisponível",
    each: "cada",
    lineTotal: "Total do item",
    subtotal: "Subtotal",
    shippingNote: "O frete é calculado no checkout.",
    unavailableWarning: (count: number) =>
      count === 1
        ? "1 item está indisponível e não entra no subtotal."
        : `${count} itens estão indisponíveis e não entram no subtotal.`,
    checkout: "Ir para o checkout",
    signInToCheckout: "Entrar para fechar a compra",
    guestNote:
      "Você está comprando como visitante. Seu carrinho fica salvo neste navegador e se funde ao carrinho da conta quando você entrar.",
    accountNote: "Este carrinho está salvo na sua conta.",
    checkoutNextSlice: "O checkout abre na próxima fatia desta loja de demonstração.",
    loading: "Carregando seu carrinho…",
    errorTitle: "Não foi possível sincronizar seu carrinho",
    errorText:
      "Seus itens estão seguros neste navegador. Verifique se a API está rodando e tente de novo.",
    retry: "Tentar de novo",
    operationError:
      "Não foi possível salvar essa alteração. Verifique sua conexão e tente de novo.",
    addError: "Não foi possível adicionar este item. Verifique sua conexão e tente de novo.",
    items: (count: number) => (count === 1 ? "1 item" : `${count} itens`),
  },
  notFound: {
    title: "Página não encontrada",
    text: "A página que você pediu não existe nesta loja.",
    backHome: "Voltar para a loja",
  },
};

export const messages: Record<Locale, Messages> = { en, "pt-BR": ptBR };

/**
 * Human wait time for the login lockout message, from the API's
 * `Retry-After` seconds. Rounds up so the screen never promises a
 * shorter wait than the server enforces.
 */
export function formatWaitTime(locale: Locale, retryAfterSeconds: number | undefined): string {
  const seconds = Math.max(1, Math.ceil(retryAfterSeconds ?? 60));
  if (seconds < 60) {
    return locale === "pt-BR"
      ? `${seconds} ${seconds === 1 ? "segundo" : "segundos"}`
      : `${seconds} ${seconds === 1 ? "second" : "seconds"}`;
  }
  const minutes = Math.ceil(seconds / 60);
  return locale === "pt-BR"
    ? `${minutes} ${minutes === 1 ? "minuto" : "minutos"}`
    : `${minutes} ${minutes === 1 ? "minute" : "minutes"}`;
}
