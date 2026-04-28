const YahooFinance = require('yahoo-finance2').default;
const yahooFinance = new YahooFinance();

const INDONESIAN_STOCKS = {
  'BBCA': { name: 'Bank Central Asia', sector: 'Finance' },
  'BBRI': { name: 'Bank Rakyat Indonesia', sector: 'Finance' },
  'BMRI': { name: 'Bank Mandiri', sector: 'Finance' },
  'BBNI': { name: 'Bank Negara Indonesia', sector: 'Finance' },
  'ASII': { name: 'Astra International', sector: 'Automotive' },
  'TLKM': { name: 'Telkom Indonesia', sector: 'Telecommunications' },
  'UNVR': { name: 'Unilever Indonesia', sector: 'Consumer Goods' },
  'ICBP': { name: 'Indofood CBP', sector: 'Food & Beverage' },
  'INDF': { name: 'Indofood Sukses Makmur', sector: 'Food & Beverage' },
  'AMRT': { name: 'Sumber Alfaria Trijaya', sector: 'Retail' },
  'KLBF': { name: 'Kalbe Farma', sector: 'Healthcare' },
  'CPIN': { name: 'Charoen Pokphand', sector: 'Agriculture' },
  'UNTR': { name: 'United Tractors', sector: 'Heavy Equipment' },
  'ADRO': { name: 'Adaro Energy', sector: 'Energy' },
  'PTBA': { name: 'Bukit Asam', sector: 'Mining' },
  'ITMG': { name: 'Indo Tambangraya Megah', sector: 'Mining' },
  'PGAS': { name: 'Perusahaan Gas Negara', sector: 'Energy' },
  'SMGR': { name: 'Semen Indonesia', sector: 'Construction' },
  'INTP': { name: 'Indocement Tunggal Prakarsa', sector: 'Construction' },
  'ANTM': { name: 'Aneka Tambang', sector: 'Mining' },
  'INCO': { name: 'Vale Indonesia', sector: 'Mining' },
  'TPIA': { name: 'Chandra Asri Petrochemical', sector: 'Chemicals' },
  'BRPT': { name: 'Barito Pacific', sector: 'Chemicals' },
  'GOTO': { name: 'GoTo Gojek Tokopedia', sector: 'Technology' },
  'ARTO': { name: 'Bank Jago', sector: 'Finance' },
  'BUKA': { name: 'Bukalapak', sector: 'Technology' },
  'MDKA': { name: 'Merdeka Copper Gold', sector: 'Mining' },
  'BREN': { name: 'Barito Renewables Energy', sector: 'Energy' },
  'AMMN': { name: 'Amman Mineral Internasional', sector: 'Mining' },
  'BYAN': { name: 'Bayan Resources', sector: 'Mining' },
  'CUAN': { name: 'Petrindo Jaya Kreasi', sector: 'Mining' },
  'PANI': { name: 'Pantai Indah Kapuk Dua', sector: 'Property' },
  'AKRA': { name: 'AKR Corporindo', sector: 'Energy' },
  'MYOR': { name: 'Mayora Indah', sector: 'Consumer Goods' },
  'SIDO': { name: 'Sido Muncul', sector: 'Healthcare' },
  'EXCL': { name: 'XL Axiata', sector: 'Telecommunications' },
  'ISAT': { name: 'Indosat Ooredoo Hutchison', sector: 'Telecommunications' },
  'TBIG': { name: 'Tower Bersama Infrastructure', sector: 'Telecommunications' },
  'TOWR': { name: 'Sarana Menara Nusantara', sector: 'Telecommunications' },
  'MNCN': { name: 'Media Nusantara Citra', sector: 'Media' },
  'SCMA': { name: 'Surya Citra Media', sector: 'Media' },
  'MIKA': { name: 'Mitra Keluarga Karyasehat', sector: 'Healthcare' },
  'HEAL': { name: 'Medikaloka Hermina', sector: 'Healthcare' },
  'SILO': { name: 'Siloam International Hospitals', sector: 'Healthcare' },
  'BSDE': { name: 'Bumi Serpong Damai', sector: 'Property' },
  'CTRA': { name: 'Ciputra Development', sector: 'Property' },
  'PWON': { name: 'Pakuwon Jati', sector: 'Property' },
  'SMRA': { name: 'Summarecon Agung', sector: 'Property' }
};

async function test() {
  try {
    const symbols = Object.keys(INDONESIAN_STOCKS).map(s => `${s}.JK`);
    const res = await yahooFinance.quote(symbols);
    console.log(`Fetched ${res.length} symbols successfully.`);
  } catch (e) {
    console.error(e);
  }
}
test();
