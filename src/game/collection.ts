import { TargetSpecies } from '../types';

export type CollectionCategory = 'av' | 'nadir' | 'koruma';

export interface SpeciesGuideEntry {
  id: TargetSpecies;
  category: CollectionCategory;
  rarityLabel: string;
  habitat: string;
  flightNote: string;
  badgeClass: string;
  frameClass: string;
  glowStyle: string;
}

export const SPECIES_GUIDE_LIST: SpeciesGuideEntry[] = [
  {
    id: 'golden',
    category: 'nadir',
    rarityLabel: 'Efsanevi',
    habitat: 'Kızıl Gün Batımı Sırtları',
    flightNote: 'Parlak sarı gövdesi ve siyah kanat uçlarıyla çevik S-eğrileri çizerek uçar. Vurulduğunda yüksek puan ve rastgele güçlendirme düşürür.',
    badgeClass: 'bg-yellow-500/20 border-yellow-400/60 text-yellow-200',
    frameClass: 'border-yellow-400/50 bg-yellow-950/25',
    glowStyle: 'bg-[radial-gradient(circle,rgba(253,224,71,0.32)_0%,transparent_70%)]',
  },
  {
    id: 'hawk',
    category: 'nadir',
    rarityLabel: 'Nadir',
    habitat: 'Yüksek Kayalıklar & Rüzgar Koridoru',
    flightNote: 'Geniş dairelerle süzülür, ardından güçlü kanat vuruşlarıyla hızlanır. Yüksek irtifada dürbünlü bonus verir.',
    badgeClass: 'bg-orange-500/20 border-orange-400/55 text-orange-200',
    frameClass: 'border-orange-400/40 bg-orange-950/20',
    glowStyle: 'bg-[radial-gradient(circle,rgba(251,146,60,0.28)_0%,transparent_70%)]',
  },
  {
    id: 'endangered_blue',
    category: 'koruma',
    rarityLabel: 'Koruma Altında',
    habitat: 'Yüksek Dağ Gölleri & Sazlıklar',
    flightNote: 'Uzun boynu ve zarif gümüş-mavi kanatlarıyla ekranı yavaşça geçer. Nesli tükenmektedir — vurulmamalıdır (-250 puan).',
    badgeClass: 'bg-sky-500/20 border-sky-300/60 text-sky-200',
    frameClass: 'border-sky-400/50 bg-sky-950/25',
    glowStyle: 'bg-[radial-gradient(circle,rgba(125,211,252,0.26)_0%,transparent_70%)]',
  },
  {
    id: 'endangered_rose',
    category: 'koruma',
    rarityLabel: 'Kritik Koruma',
    habitat: 'Sığ Göller & Sulak Alanlar',
    flightNote: 'Uzun pembe bacakları, kıvrık gagası ve gül-siyah kanatlarıyla hemen ayrılır. Yavaş süzülür; vurulduğunda ceza verir (-350 puan).',
    badgeClass: 'bg-pink-500/20 border-pink-300/60 text-pink-200',
    frameClass: 'border-pink-400/50 bg-pink-950/25',
    glowStyle: 'bg-[radial-gradient(circle,rgba(249,168,212,0.28)_0%,transparent_70%)]',
  },
  {
    id: 'partridge',
    category: 'av',
    rarityLabel: 'Orta Nadir',
    habitat: 'Çalılık Yamaçlar',
    flightNote: 'Sık kanat çırpma hamleleri ve yumuşak alçalıp yükselme eğrileriyle uçar. Dengeli puan ve kredi kazandırır.',
    badgeClass: 'bg-amber-500/20 border-amber-400/45 text-amber-200',
    frameClass: 'border-amber-400/30 bg-slate-900/60',
    glowStyle: 'bg-[radial-gradient(circle,rgba(245,158,11,0.2)_0%,transparent_70%)]',
  },
  {
    id: 'duck',
    category: 'av',
    rarityLabel: 'Yaygın',
    habitat: 'Göl Yüzeyi & Kıyı Şeridi',
    flightNote: 'Düzenli ritmik kanat vuruşlarıyla geniş yaylar çizerek uçar. Kombo serisi başlatmak için ideal hedeftir.',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/45 text-emerald-200',
    frameClass: 'border-emerald-400/30 bg-slate-900/60',
    glowStyle: 'bg-[radial-gradient(circle,rgba(52,211,153,0.2)_0%,transparent_70%)]',
  },
];

export function formatLastSeen(ts?: number): string {
  if (!ts) return 'Henüz yok';
  try {
    return new Date(ts).toLocaleDateString('tr-TR', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Kayıtlı';
  }
}
