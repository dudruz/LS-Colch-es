// Configuração do Supabase (Project Settings → API).
// A "anon public key" pode ficar no código: ela é pública por natureza e o banco
// está protegido pelas regras de segurança (RLS). NUNCA coloque aqui a service_role key.
export const SUPABASE_URL = 'https://llvmvdosautpzlmeggcr.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_nGCy14BgMl6MmYqNVn6LwA_sc_lJYyV';

// Fuso e país usados em datas e links de WhatsApp
export const FUSO = 'America/Sao_Paulo';
export const DDI = '55';

// Logo oficial da Ortobom (ex.: 'assets/img/ortobom.svg'). Vazio = mostra o nome em texto.
export const LOGO_ORTOBOM = 'assets/img/ortobom.png';

// Rastreamento para o tráfego pago. Deixe vazio até ter os IDs.
export const META_PIXEL_ID = '1502008544715011'; // Pixel "LS Colchões – Site" (portfólio 313 - LS Colchões)
export const GA4_ID = 'G-Y6LCNFR7LL';         // GA4 lscolchoes.com.br (comercial@lscolchoes.com.br)
export const GOOGLE_ADS_ID = '';              // ex.: 'AW-123456789' (quando a conta do Google Ads existir)
export const GOOGLE_ADS_WHATS = '';           // rótulo da conversão "Clique no WhatsApp"
