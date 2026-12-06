export interface MathEra {
  id: string;
  index: number;
  period: string;
  caption: string;
  storyAlt: string;
  portalLabel: string;
  inkHex: string;
}

export const MATH_ERAS: readonly MathEra[] = [
  {
    id: 'ishango',
    index: 0,
    period: 'c. 20.000 a. C.',
    caption: 'c. 20.000 a. C. — Lago Eduardo: tallando los primeros primos en el hueso de Ishango',
    storyAlt:
      'Orilla del lago Eduardo al atardecer: dos personas junto al fuego sostienen el hueso de Ishango con muescas de números primos mientras la luna llena brilla sobre el agua.',
    portalLabel: 'La luna llena sobre el lago Eduardo',
    inkHex: '#1f2348',
  },
  {
    id: 'babilonia',
    index: 1,
    period: 'c. 1800 a. C.',
    caption: 'c. 1800 a. C. — Babilonia y el Nilo: tablillas de arcilla y cuerdas 3-4-5',
    storyAlt:
      'Bajo un cielo dorado con zigurat y pirámides al fondo, un escriba graba cuñas en la tablilla Plimpton 322 mientras dos agrimensores tensan una cuerda anudada 3-4-5.',
    portalLabel: 'El arco azul de la puerta de Ishtar',
    inkHex: '#1d2a52',
  },
  {
    id: 'alejandria',
    index: 2,
    period: 'c. 300 a. C.',
    caption: 'c. 300 a. C. — Alejandría: Euclides e Hipatia trazan la geometría en la arena',
    storyAlt:
      'Columnata soleada frente al mar Egeo y el faro de Alejandría: Euclides e Hipatia dibujan con compás y regla sobre una mesa de arena junto a rollos de papiro.',
    portalLabel: 'El astrolabio de bronce en el centro de la biblioteca',
    inkHex: '#1c264f',
  },
  {
    id: 'cero-algebra',
    index: 3,
    period: 's. VIII – IX',
    caption: 's. VIII – IX — India y Bagdad: Brahmagupta nombra el cero y Al-Juarismi crea el álgebra',
    storyAlt:
      'Patio nocturno de la Casa de la Sabiduría iluminado por faroles: Brahmagupta contempla el círculo del cero y Al-Juarismi equilibra ecuaciones junto a una balanza.',
    portalLabel: 'El rosetón geométrico de ocho puntas',
    inkHex: '#192647',
  },
  {
    id: 'calculo',
    index: 4,
    period: '1666',
    caption: '1666 — El huerto de Newton y los cuadernos de Leibniz: nace el cálculo',
    storyAlt:
      'Un manzano cargado de frutos al atardecer: Isaac Newton observa caer una manzana trazando su curva mientras Leibniz dibuja integrales y tangentes sobre el valle.',
    portalLabel: 'La lente del telescopio sobre el escritorio',
    inkHex: '#1e254a',
  },
  {
    id: 'euler',
    index: 5,
    period: '1736',
    caption: '1736 — Königsberg: Euler pasea por los siete puentes e inventa los grafos',
    storyAlt:
      'Vista de Königsberg junto al río Pregel con techos rojos, barcos de vela y siete puentes de piedra mientras Leonhard Euler camina bosquejando nodos y aristas.',
    portalLabel: 'La rosa náutica del cartógrafo sobre la isla',
    inkHex: '#1c2749',
  },
  {
    id: 'riemann',
    index: 6,
    period: '1854',
    caption: '1854 — Gotinga: Riemann curva el espacio y Noether revela las simetrías',
    storyAlt:
      'Aula y observatorio del siglo XIX bajo un cielo estrellado curvo: Bernhard Riemann dibuja triángulos hiperbólicos en la pizarra mientras Emmy Noether estudia anillos y simetría.',
    portalLabel: 'El ventanal hiperbólico del observatorio',
    inkHex: '#182246',
  },
  {
    id: 'turing',
    index: 7,
    period: '1936 – 1948',
    caption: '1936 – 1948 — Bletchley y Bell Labs: Turing, Ada Lovelace y la cinta binaria',
    storyAlt:
      'Taller iluminado por lámparas de latón: Alan Turing lee una cinta infinita de ceros y unos mientras Claude Shannon observa ondas de información en un osciloscopio.',
    portalLabel: 'La pantalla circular del rotor y osciloscopio',
    inkHex: '#1b2447',
  },
  {
    id: 'fractales',
    index: 8,
    period: '1980',
    caption: '1980 — Costas, helechos y nubes: Mandelbrot descubre la geometría fractal',
    storyAlt:
      'Acantilado luminoso frente al mar donde olas, helechos y nubes al atardecer adoptan espirales fractales y la mariposa de Lorenz mientras Mandelbrot señala el horizonte con una niña.',
    portalLabel: 'La espiral áurea del nautilus fractal',
    inkHex: '#1a2748',
  },
  {
    id: 'era-2026',
    index: 9,
    period: '2026',
    caption: '2026 — Hoy: demostración formal en Lean, variedades y descubrimiento compartido',
    storyAlt:
      'Pabellón luminoso de madera y vidrio en 2026 con jardines al amanecer: matemáticos colaboran alrededor de árboles de demostración formal y variedades flotantes mirando hacia el futuro.',
    portalLabel: 'El prisma de cristal de 2026 hacia un nuevo ciclo',
    inkHex: '#1b244c',
  },
] as const;
