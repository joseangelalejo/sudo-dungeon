/** Pixel art original 12x12. Cada letra es un color de la paleta; "." es transparente. */
export const palette: Record<string, string> = {
  k: '#0b0f14', w: '#e8f0f2', g: '#39d98a', G: '#1f8a58', r: '#ff4d5e', R: '#9e2433', y: '#ffd166',
  o: '#f08a3c', b: '#4ea8ff', B: '#2456a6', p: '#b07cff', P: '#5e3a99', s: '#f2c29a', n: '#8a5a36', a: '#9aa8b4', A: '#566370',
};
export const sprites: Record<string, string[]> = {
  sysadmin: ['....nnnn....','...nnnnnn...','...nssssn...','...skssks...','...ssssss...','....snns....','..BBBbbBBB..','.sBBbbbbBBs.','.sBBBBBBBBs.','...BBBBBB...','...AA..AA...','...kk..kk...'],
  pentester: ['....kkkk....','...kkkkkk...','..kkAAAAkk..','..kAgAAgAk..','..kAAAAAAk..','...kkkkkk...','..kkkggkkk..','.skkkkkkkks.','.skkkkkkkks.','...kkkkkk...','...AA..AA...','...ww..ww...'],
  devops: ['....yyyy....','...yyyyyy...','..yyyyyyyy..','...skssks...','...ssssss...','....ssss....','..PPpppPPP..','.sPPpwwpPPs.','.sPPPPPPPPs.','...PPPPPP...','...BB..BB...','...kk..kk...'],
  bug: ['..k......k..','...k....k...','....rrrr....','...rwrrwr...','.k.rkrrkr.k.','..krrrrrrk..','...rRrrRr...','.kkrrRRrrkk.','...rrRRrr...','..krrrrrrk..','.k..rrrr..k.','............'],
  worm: ['............','............','......ggg...','.....gwgwg..','.....gkgkg..','.....ggggg..','......GGG...','..ggg.ggg...','.gGGGgGGg...','.ggg.ggg....','............','............'],
  trojan: ['.......nn...','......nnnn..','.....nnknn..','....nnnnnn..','...nnn.nnn..','.......nnn..','..nnnnnnnn..','.nnnnnnnnn..','.noonnnoon..','.nn.....nn..','.yy.....yy..','yyyyyyyyyyyy'],
  spyware: ['............','............','....pppp....','..ppwwwwpp..','.pwwwbbwwwp.','pwwwbkkbwwwp','pwwwbkkbwwwp','.pwwwbbwwwp.','..ppwwwwpp..','....pppp....','...P.PP.P...','..P..PP..P..'],
  miner: ['............','....yyyy....','..yyooooyy..','..yoyyyyoy..','.yoyykkyyoy.','.yoykyyyyoy.','.yoykyyyyoy.','.yoyykkyyoy.','..yoyyyyoy..','..yyooooyy..','..k.yyyy.k..','.kk......kk.'],
  ransomware: ['...RRRRRR...','..RR....RR..','..R......R..','.rrrrrrrrrr.','rryyrrrryyrr','rrykrrrrkyrr','rrrrrrrrrrrr','rrrrkkkkrrrr','rrkwkwkwkwrr','rrkkkkkkkkrr','rrrrrrrrrrrr','.RRRRRRRRRR.'],
  backup: ['............','..bbbbbbbb..','.bwwwwwwwwb.','.bbbbbbbbbb.','.BBBBBBBBgB.','.bbbbbbbbbb.','.BBBBBBBBgB.','.bbbbbbbbbb.','.BBBBBBBBgB.','..bbbbbbbb..','............','............'],
  coffee: ['............','....a..a....','...a..a.....','....a..a....','............','..wwwwwww...','..wnnnnnwww.','..wwwwwww.w.','..wwwwwwwww.','...wwwww....','.aaaaaaaaa..','............'],
  antivirus: ['............','..gggggggg..','..gGGGGGGg..','..gGGGGwGg..','..gGGGwwGg..','..gwGwwGGg..','..gwwwGGGg..','...gwGGGg...','....gGGg....','.....gg.....','............','............'],
  armor: ['............','..aa....aa..','.aaaa..aaaa.','.aAaaaaaaAa.','.aAaawwaaAa.','..AaawwaaA..','..aaaaaaaa..','..aAaaaaAa..','..aaAAAAaa..','...aaaaaa...','............','............'],
  weapon: ['..........w.','.........ww.','........wa..','.......wa...','......wa....','.....wa.....','..y.wa......','..yya.......','...yy.......','..n.yy......','.nn.........','.n..........'],
};
