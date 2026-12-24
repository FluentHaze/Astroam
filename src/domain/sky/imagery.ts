/** ESA/Hubble images, CC BY 4.0. Full visible credits accompany each preview.
 * Local WebP versions are scaled down; original observations are linked.
 */
type ReferenceImage = {
  id: string;
  credit: string;
  description: string;
  width: number;
  height: number;
};
const shared = 'NASA/ESA and the Hubble Heritage Team (STScI/AURA)';
export const SKY_IMAGES: Record<string, ReferenceImage> = {
  M31: {
    id: 'heic2501a',
    credit: 'NASA, ESA, B. Williams (University of Washington)',
    description: '哈勃仙女座全景拼接影像',
    width: 760,
    height: 178,
  },
  M33: {
    id: 'heic1901a',
    credit:
      'NASA, ESA, and M. Durbin, J. Dalcanton, and B. F. Williams (University of Washington)',
    description: '哈勃三角座中心与内部旋臂拼接图',
    width: 760,
    height: 428,
  },
  M51: {
    id: 'heic0506a',
    credit:
      'NASA, ESA, S. Beckwith (STScI), and The Hubble Heritage Team (STScI/AURA)',
    description: '哈勃涡状星系及伴星系影像',
    width: 760,
    height: 527,
  },
  M81: {
    id: 'heic0710a',
    credit: `${shared}. Acknowledgment: A. Zezas and J. Huchra (Harvard-Smithsonian Center for Astrophysics)`,
    description: '哈勃波德星系多波段合成图',
    width: 760,
    height: 511,
  },
  M82: {
    id: 'heic0604a',
    credit: `${shared}. Acknowledgment: J. Gallagher (University of Wisconsin), M. Mountain (STScI) and P. Puxley (NSF)`,
    description: '哈勃雪茄星系星暴影像',
    width: 680,
    height: 530,
  },
  M101: {
    id: 'heic0602a',
    credit:
      'ESA & NASA. Acknowledgements: K.D. Kuntz (GSFC), F. Bresolin (University of Hawaii), J. Trauger (JPL), J. Mould (NOAO), Y.-H. Chu (University of Illinois, Urbana); image processing: Davide De Martin (ESA/Hubble); CFHT/J.-C. Cuillandre/Coelum; George Jacoby, Bruce Bohannan, Mark Hanna/NOAO/AURA/NSF',
    description: '哈勃与地基观测风车星系合成图',
    width: 678,
    height: 530,
  },
  M104: {
    id: 'opo0328a',
    credit: shared,
    description: '哈勃草帽星系拼接影像',
    width: 760,
    height: 426,
  },
};
export const imageSource = (id: string) =>
  `https://esahubble.org/images/${SKY_IMAGES[id].id}/`;
export const imageUrl = (id: string) =>
  `${import.meta.env.BASE_URL}sky-images/${id}.webp`;
