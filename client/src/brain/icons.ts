// Pixel art icons, 14 x 13. Each letter is a palette color; a dot is empty.
const PALETTE: Record<string, string> = {
  b: '#fff1dc', c: '#e6cfae', o: '#ffd166', O: '#d99a34', l: '#f2a04f', L: '#a5592c', v: '#ef4450', V: '#a92a3c', r: '#ffb3bd', R: '#f07a8c',
  a: '#8cc8f2', A: '#4a7fc4', g: '#8fce7a', G: '#4b8d53', k: '#2a0f17', p: '#8a4a30', s: '#c3bcb8', S: '#847b7d', u: '#c49bea',
};
const DRAWINGS: Record<string, string> = {
  brain: '...rrr..rrr...|.rrRrrVVrrRrr.|rrrRRrVVrRRrrr|rRrrrrVVrrrrRr|rRRrRrVVrRrRRr|rrrrRrVVrRrrrr|rRrRRrVVrRRrRr|rRRrrrVVrrrRRr|rrrrRrVVrRrrrr|.rRRrrVVrrRRr.|..rrrrVVrrrr..|....rr..rr....',
  chat: 'bbbbbbbbbbbb|bbvvbbbbvvbb|bvvvvbbvvvvb|bvvvvvvvvvvb|bvvvvvvvvvvb|bbvvvvvvvvbb|bbbvvvvvvbbb|bbbbvvvvbbbb|bbbbbvvbbbbb|bbbbbbbbbbbb|..bbb.......|..bb........|..b.........',
  page: 'oooooooooooooo|ovovoooooooooo|bbbbbbbbbbbbbb|bbbaaabbbbbbbb|bbaaggabbkkkkb|baagggaabbbbbb|baaggaaabkkkbb|baagaaaabbbbbb|bbaaggabbkkkkb|bbbaaabbbbbbbb|bbbbbbbbbbbbbb',
  video: 'bbbbbbbb|bvvvvvvb|bvvvvvvb|bvbvvvvb|bvbbbvvb|bvbbbbvb|bvbbbbvb|bvbbbvvb|bvbvvvvb|bvvvvvvb|bvvvvvvb|booooVVb|bbbbbbbb',
  briefcase: '....ssssss....|....s....s....|.llllllllllll.|llllllllllllll|llllllllllllll|llllllllllllll|pppppoooopppppp|lllllooOollllll|LllllooollllLL|llllllllllllll|llllllllllllll|.LLLLLLLLLLLL.',
  paw: '...bb....bb...|..bbb....bbb..|..bbb....bbb..|bb.bb....bb.bb|bbb........bbb|bbb..bbbb..bbb|.bb.bbbbbb.bb.|...bbbbbbbb...|..bbbbbbbbbb..|..bbbbbbbbbb..|..bbbbbbbbbb..|...bbb..bbb...',
  shop: '.vvbbvvbbvvbb.|vvvbbvvbbvvbbb|vvvbbvvbbvvbbb|vv.bb.vv.bb.vv|.oooooooooooo.|.oaaaaoooppppo.|.oaaaaooopppo..|.oaaaaoooppppo.|.oaaaaoooppOpo.|.oooooooopppp.|.oooooooopppp.|OOOOOOOOOOOOOO',
  moon: '....bbbb....o.|..bbbbb....ooo|.bbbb.......o.|.bbb..........|bbbb.....o....|bbbb..........|bbbb..........|bbbbb.......b.|.bbbbb....bbb.|.bbbbbbbbbbb..|..cbbbbbbbbc..|....cbbbbc....',
  target: '....bbbbb...oo|..bbvvvvvbboo.|.bvvbbbbbvoo..|.bvbbbbbboovb.|bvbbvvvookbbvb|bvbbvvookvbbvb|bvbbvvkkvvbbvb|bvbbvvvvvvbbvb|.bvbbvvvvbbvb.|.bvvbbbbbbvvb.|..bbvvvvvvbb..|....bbbbbb....',
  bank: '......oo......|....oooooo....|..oooooooooo..|oooooooooooooo|.bb..bb..bb...|.bb..bb..bb.b.|.bc..bc..bc.b.|.bc..bc..bc.b.|.bc..bc..bc.b.|.bb..bb..bb.b.|oooooooooooooo|OOOOOOOOOOOOOO',
  gamepad: '...ss....ss...|.bbbbbbbbbbbb.|bbbbbbbbbbbbbb|bbkbbbbbbbvbbb|bkkkbbssbobbgb|bbkbbbbbbbabbb|bbbbbbbbbbbbbb|bbbbSbbbbSbbbb|bbbbbbbbbbbbbb|bbbbb....bbbbb|bbbb......bbbb|.cc........cc.',
  cube: '......aa......|....aaaaaa....|..aaaaaaaaaa..|.aaaaaaaaaaaa.|.AAaaaaaaaabb.|.AAAAaaaabbbb.|.AAAAAAbbbbbb.|.AAAAAAbbbbbb.|.AAAAAAbbbbbb.|.AAAAAAbbbbbb.|...AAAAbbbb...|.....AAbb.....',
  mic: '....ssss....|...sSsSsS...|...SsSsSs...|...sSsSsS...|...SsSsSs...|.o.oooooo.o.|.o.kkkkkk.o.|.o.kkkkkk.o.|.oo.kkkk.oo.|..oooooooo..|.....oo.....|.....oo.....|...oooooo...',
  flask: '...bbbbbb...|....b..b....|....b..b....|....b..b....|....b..b....|...bb..bb...|...bggggb...|..bggbgggb..|..bggggggb..|.bggggbgggb.|.bgbgggggGb.|.bGGGGGGGGb.|..bbbbbbbb..',
  rocket: '.....bb.....|....bbbb....|....bvvb....|...bbbbbb...|...bbaabb...|...baaaab...|...bbaabb...|...bbbbbb...|..vbbbbbbv..|.vvbbbbbbvv.|.vv.oooo.vv.|....oooo....|.....vv.....',
  star: '......oo......|......oo......|.....oooo.....|.....oooo.....|oooooooooooooo|.oooobbbboooo.|..oobbbbbooo..|...oobbbooo...|...oooooooo...|..oooo..oooo..|..oo......oo..|.OO........OO.',
  leaf: '..........ggg.|......gggggggg|....ggggggggb.|...gggggggbgg.|..ggggggbggg..|..gggggbgggg..|..ggggbggggg..|..gggbggggg...|..ggbggggg....|..gbgggg......|..bGG.........|.b............',
  mug: '...s...s......|....s...s.....|...s...s......|..............|bbbbbbbbbbb...|bppppppppbbbb.|bbbbbbbbbbb.bb|bbbbbbbbbbb.bb|bbbbbbbbbbbbb.|.bbbbbbbbb....|..bbbbbbb.....|cccccccccccc..',
  flag: 'ss............|ssvvvvv.......|ssvvvvvvvvvvv.|ssvvvvvvvvvv..|ssvvvvvvvvv...|ssvvvvvvvvvv..|ssVVVVVvvvvvv.|ss....VVVVV...|ss............|ss............|ss............|ssss..........',
  gem: '..aaaaaaaaaa..|.abaaaabaaaaa.|abaaaabbbaaaaa|AAAAAAAAAAAAAA|.aabaaaaaaaaA.|..aabaaaaaaA..|...aabaaaaA...|....aabaaA....|.....aaaA.....|......aA......',
  book: '.VVVVV..VVVVV.|VbbbbbVVbbbbbV|VbkkkbVVbkkkbV|VbbbbbVVbbbbbV|VbkkkbVVbkkbbV|VbbbbbVVbbbbbV|VbkkbbVVbkkkbV|VbbbbbVVbbbbbV|VbbbbbVVbbbbbV|VVVVVVVVVVVVVV|.VVVVV..VVVVV.',
  robot: '......vv......|......ss......|..ssssssssss..|..sbbbbbbbbs..|S.sbaabbaabs.S|SssbaabbaabssS|S.sbbbbbbbbs.S|..sbkkkkkkbs..|..ssssssssss..|....SSSSSS....|..ssssssssss..|..ssovsssgss..',
  terminal: 'ssssssssssssss|svsosgssssssss|kkkkkkkkkkkkkk|kkkkkkkkkkkkkk|kgkkkkkkkkkkkk|kkgkkkkkkkkkkk|kkkgkkkkkkkkkk|kkgkkkkkkkkkkk|kgkkbbbbbkkkkk|kkkkkkkkkkkkkk|kkkkkkkkkkkkkk',
  monitor: 'SSSSSSSSSSSSSS|SaaaaaaaaaaaaS|SabbaaaaaaaaaS|SabaaaaaaaaaaS|SaaaaaaaaaaaaS|SaaaaaaaggaaaS|SaagaaaggggaaS|SgggggggggggGS|SSSSSSSSSSSSSS|.....SSSS.....|.....ssss.....|...ssssssss...',
  chef: '....bbbbb.....|..bbbbbbbbb...|.bbbbbbbbbbb..|.bbbbbbbbbbb..|..bbbbbbbbb...|..bcbbcbbcb...|..bcbbcbbcb...|..bbbbbbbbb...|..vvvvvvvvv...|..VVVVVVVVV...',
  server: 'ssssssssssss|sbbbbbbbgbos|ssssssssssss|SSSSSSSSSSSS|ssssssssssss|sbbbbbbbgbos|ssssssssssss|SSSSSSSSSSSS|ssssssssssss|sbbbbbbbgbvs|ssssssssssss|SSSSSSSSSSSS',
  crown: 'o.....oo.....o|oo...oooo...oo|ooo..oooo..ooo|oooo.oooo.oooo|oooooooooooooo|ooovoooooovooo|ooooooaaoooooo|ooovoooooovooo|OOOOOOOOOOOOOO|bbbbbbbbbbbbbb|OOOOOOOOOOOOOO',
  clapper: 'kkbbkkbbkkbbkk|bbkkbbkkbbkkbb|kkkkkkkkkkkkkk|kkkkkkkkkkkkkk|kkkkkokkkkkkkk|kkkkkoookkkkkk|kkkkkoooookkkk|kkkkkoookkkkkk|kkkkkokkkkkkkk|kkkkkkkkkkkkkk|kkkkkkkkkkkkkk',
};
export const WIDTH = 15; export const HEIGHT = 13;
const ready = new Map<string, string>();

/** The icon as an image, drawn once. An unknown name becomes a star. */
export function icon(name: string): HTMLImageElement {
  const n = name in DRAWINGS ? name : 'star';
  let url = ready.get(n);
  if (!url) {
    const lines = DRAWINGS[n].split('|');
    const c = document.createElement('canvas'); c.width = WIDTH; c.height = HEIGHT;
    const p = c.getContext('2d')!;
    const x0 = Math.floor((WIDTH - Math.max(...lines.map((l) => l.length))) / 2); const y0 = Math.floor((HEIGHT - lines.length) / 2);
    lines.forEach((l, y) => [...l].forEach((k, x) => { if (k !== '.') { p.fillStyle = PALETTE[k]; p.fillRect(x0 + x, y0 + y, 1, 1); } }));
    url = c.toDataURL(); ready.set(n, url);
  }
  const i = new Image(); i.src = url; i.alt = ''; i.className = 'icon'; i.draggable = false;
  return i;
}
