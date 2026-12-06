/**
 * The story: fourteen drawings, each one inside the last. Dates and claims were
 * checked against standard histories of mathematics; where a story is a legend or
 * an interpretation, the text says so.
 */

export interface Era {
  id: string;
  /** Short date for the tag. */
  when: string;
  /** Place and theme for the tag. */
  title: string;
  /** Two or three sentences for the story panel. */
  story: string;
  /** People in the drawing. */
  people: string;
  /** What the drawing shows, for screen readers. */
  alt: string;
  /** Portal centre and radius in scene units, and the zoom ratio into the next drawing. */
  portal: { x: number; y: number; r: number };
  ratio: number;
}

export const ERAS: readonly Era[] = [
  {
    id: 'ishango',
    when: 'Hace unos 20.000 años',
    title: 'Lago Eduardo: el hueso de Ishango',
    story:
      'A orillas del lago Eduardo, en el centro de África, alguien talló grupos de muescas en un hueso de babuino. Es uno de los objetos de conteo más antiguos que conocemos. Hay quien ve en sus columnas 11, 13, 17 y 19, los primos entre 10 y 20; la mayoría de especialistas cree que es una coincidencia o un calendario lunar.',
    people: 'Pescadores y talladores del Paleolítico superior',
    alt: 'Atardecer en el lago Eduardo. Una talladora marca muescas en un hueso junto al fuego, un niño cuenta con los dedos, hay pescadores en una canoa, hipopótamos en el agua y una luna llena enorme saliendo sobre los volcanes.',
    portal: { x: 0, y: -235, r: 150 },
    ratio: 5.1,
  },
  {
    id: 'babilonia',
    when: 'c. 1800 a. C.',
    title: 'Babilonia: la escuela de escribas',
    story:
      'En las escuelas de escribas se calculaba en base 60, y de ahí vienen nuestros 60 minutos y 360 grados. La tablilla YBC 7289 muestra un cuadrado con sus diagonales y una aproximación de la raíz de 2 con un error menor que una millonésima. La tablilla Plimpton 322 enumera ternas pitagóricas como 119, 120 y 169, más de mil años antes de Pitágoras.',
    people: 'Escribas y aprendices de la época paleobabilónica',
    alt: 'Patio de una escuela de escribas junto al Éufrates, con un zigurat al fondo. Un maestro escribe cuñas en arcilla fresca, una aprendiz sostiene una tablilla redonda con un cuadrado y sus diagonales, y hay palmeras, barcas de junco y tablillas secándose al sol.',
    portal: { x: 30, y: -40, r: 135 },
    ratio: 5.6,
  },
  {
    id: 'egipto',
    when: 'c. 1550 a. C.',
    title: 'Egipto: el papiro de Ahmes',
    story:
      'El escriba Ahmes copió el papiro que hoy llamamos Rhind: más de 80 problemas de fracciones, repartos de pan, áreas y volúmenes. Para el área del círculo usaba un valor equivalente a π ≈ 3,16. Tras cada crecida del Nilo había que volver a medir los campos con cuerdas anudadas.',
    people: 'El escriba Ahmes y agrimensores',
    alt: 'Orillas del Nilo al atardecer, con pirámides al fondo. El escriba Ahmes, sentado, escribe en un papiro; dos agrimensores tensan una cuerda anudada sobre un campo recién inundado; hay ibis, papiros y un barco de vela sobre el río, bajo un gran sol.',
    portal: { x: 0, y: -250, r: 145 },
    ratio: 5.3,
  },
  {
    id: 'alejandria',
    when: 'c. 300 a. C.',
    title: 'Alejandría: los Elementos de Euclides',
    story:
      'En Alejandría, Euclides reunió la geometría de su tiempo en los Elementos: trece libros que parten de definiciones y postulados y lo demuestran todo paso a paso. Allí está la prueba de que hay infinitos números primos. Fue libro de texto durante más de dos mil años.',
    people: 'Euclides y sus estudiantes',
    alt: 'Pórtico de columnas junto al mar en Alejandría, con el faro al fondo y barcos. Euclides, con compás, traza figuras en una mesa de arena rodeado de estudiantes; hay rollos de papiro en estantes y un círculo perfecto dibujado en la arena.',
    portal: { x: 10, y: 215, r: 120 },
    ratio: 6.4,
  },
  {
    id: 'india',
    when: '628',
    title: 'India: Brahmagupta y el cero',
    story:
      'En su Brahmasphutasiddhanta, Brahmagupta trató el cero como un número con reglas propias: a + 0 = a y a · 0 = 0. También explicó cómo operar con «deudas» y «fortunas», es decir, negativos y positivos. Se equivocó en una cosa: dijo que 0 / 0 = 0, algo que hoy no aceptamos.',
    people: 'Brahmagupta y sus alumnos',
    alt: 'Patio de piedra rojiza en el norte de la India bajo un gran baniano. Brahmagupta escribe reglas sobre una tabla de arena; en la pared hay pintado un cero enorme; una alumna sostiene hojas de palma escritas, y un pavo real y unas lámparas de aceite completan la escena.',
    portal: { x: 250, y: -150, r: 125 },
    ratio: 6.1,
  },
  {
    id: 'bagdad',
    when: 'c. 820',
    title: 'Bagdad: Al-Juarismi y el álgebra',
    story:
      'En la Casa de la Sabiduría de Bagdad, Al-Juarismi escribió un libro para resolver ecuaciones «completando y equilibrando». De la palabra al-jabr viene «álgebra», y de su nombre latinizado viene «algoritmo». Sus libros llevaron a Europa las cifras indias que hoy usamos.',
    people: 'Al-Juarismi y estudiosos de la Casa de la Sabiduría',
    alt: 'Biblioteca con arcos de herradura y azulejos de noche. Al-Juarismi resuelve una ecuación junto a una balanza; un astrónomo sostiene un astrolabio enorme; hay libros, lámparas, una fuente y la luna sobre el Tigris tras las ventanas.',
    portal: { x: -230, y: -60, r: 130 },
    ratio: 5.8,
  },
  {
    id: 'pisa',
    when: '1202',
    title: 'Pisa: Fibonacci y los conejos',
    story:
      'Leonardo de Pisa, Fibonacci, aprendió las cifras indoarábigas en el norte de África y las explicó en el Liber Abaci para los mercaderes. Allí planteó el problema de los conejos que da 1, 1, 2, 3, 5, 8, 13... La torre de Pisa estaba entonces a medio construir y su obra, detenida.',
    people: 'Fibonacci y mercaderes',
    alt: 'Mercado junto al puerto de Pisa. Fibonacci enseña cuentas a unos mercaderes ante una mesa con monedas; detrás, la catedral y la torre a medio construir; un corral con conejos, barcos de mercancías y un gran tonel cuyo fondo redondo se abre como una ventana.',
    portal: { x: -200, y: 120, r: 120 },
    ratio: 6.5,
  },
  {
    id: 'newton',
    when: '1666',
    title: 'Woolsthorpe: Newton y la luz',
    story:
      'Con Cambridge cerrada por la peste, el joven Isaac Newton trabajó en la granja de su familia. Allí desarrolló su método de las fluxiones, el cálculo, y separó la luz blanca en colores con un prisma. Leibniz llegó al cálculo por su cuenta hacia 1675 y lo publicó primero, en 1684. Lo de la manzana es una anécdota que Newton contó de mayor.',
    people: 'Isaac Newton',
    alt: 'Habitación de Newton en Woolsthorpe. Un rayo de sol entra por un agujero redondo en la contraventana, atraviesa un prisma y pinta un arcoíris en la pared. Newton escribe fluxiones en su escritorio; por la ventana se ve el manzano y un gato duerme junto a la chimenea.',
    portal: { x: -260, y: -190, r: 110 },
    ratio: 7,
  },
  {
    id: 'euler',
    when: '1736',
    title: 'Königsberg: los siete puentes',
    story:
      'Los vecinos de Königsberg se preguntaban si se podía pasear cruzando cada uno de sus siete puentes una sola vez. Leonhard Euler, desde San Petersburgo, demostró que no: basta contar cuántos puentes llegan a cada orilla. Así nació la teoría de grafos.',
    people: 'Vecinos de Königsberg y, en su artículo, Leonhard Euler',
    alt: 'Vista de Königsberg con el río Pregel, la isla de la catedral y siete puentes llenos de paseantes. En un balcón, sobre la baranda, el papel de Euler con el grafo de cuatro puntos y siete líneas; la esfera del reloj de la torre brilla al atardecer.',
    portal: { x: 175, y: -265, r: 105 },
    ratio: 7.3,
  },
  {
    id: 'lovelace',
    when: '1843',
    title: 'Londres: Ada Lovelace',
    story:
      'Ada Lovelace tradujo un artículo sobre la Máquina Analítica de Charles Babbage y añadió notas tres veces más largas. En la nota G describió paso a paso cómo calcular números de Bernoulli: se considera el primer programa publicado. También intuyó que una máquina así podría trabajar con símbolos y música, no solo con números.',
    people: 'Ada Lovelace y Charles Babbage',
    alt: 'Salón victoriano con papel pintado y chimenea. Ada Lovelace escribe sus notas junto a un fragmento de la máquina de Babbage, lleno de engranajes de latón; Babbage gira una manivela; hay tarjetas perforadas sobre la mesa y lluvia de Londres en la ventana.',
    portal: { x: 180, y: -70, r: 125 },
    ratio: 6.2,
  },
  {
    id: 'noether',
    when: '1918',
    title: 'Gotinga: Emmy Noether',
    story:
      'En Gotinga, la ciudad de Gauss y Riemann, Emmy Noether demostró que cada simetría de las leyes físicas va unida a una cantidad que se conserva: la energía, el momento, el giro. A las mujeres no se les permitía ser profesoras y durante años dio sus clases bajo el nombre de David Hilbert. Después transformó el álgebra abstracta.',
    people: 'Emmy Noether y sus estudiantes',
    alt: 'Aula de Gotinga con una gran pizarra llena de fórmulas. Emmy Noether, con gafas, señala un globo terráqueo que gira mientras sus estudiantes la escuchan; por la ventana se ven tejados y el campanario de la ciudad.',
    portal: { x: -250, y: -25, r: 120 },
    ratio: 6.4,
  },
  {
    id: 'turing',
    when: '1936 · 1940',
    title: 'Bletchley Park: Alan Turing',
    story:
      'En 1936 Alan Turing imaginó una máquina con una cinta infinita que puede calcular todo lo calculable, y probó que hay preguntas que ninguna máquina puede decidir. En la guerra, en Bletchley Park, diseñó la Bombe, mejorada por Gordon Welchman, que ayudaba a descifrar los mensajes Enigma. Allí trabajaban miles de personas, la mayoría mujeres.',
    people: 'Alan Turing y el equipo de Bletchley Park',
    alt: 'Barracón de Bletchley Park con una Bombe llena de tambores de colores. Alan Turing examina los tambores con una lupa junto a dos compañeras del equipo; sobre la mesa hay una máquina Enigma y una cinta de ceros y unos, y por la ventana se ve la casa de ladrillo.',
    portal: { x: 210, y: -95, r: 115 },
    ratio: 6.7,
  },
  {
    id: 'mandelbrot',
    when: '1980',
    title: 'Nueva York: Mandelbrot y los fractales',
    story:
      'En el centro de investigación de IBM, Benoît Mandelbrot usó ordenadores para dibujar el conjunto que hoy lleva su nombre: una sola regla, z → z² + c, que da formas infinitamente complejas. En 1975 había acuñado la palabra «fractal» para costas, nubes y helechos que se parecen a sí mismos a cualquier escala.',
    people: 'Benoît Mandelbrot y un equipo de IBM',
    alt: 'Laboratorio de IBM en 1980. De la pared cuelga un enorme conjunto de Mandelbrot impreso en papel continuo, con la fórmula z → z² + c. Mandelbrot lo señala junto a un terminal con el programa que lo dibuja, y una niña mira un helecho con una lupa: también se parece a sí mismo.',
    portal: { x: -95, y: -80, r: 115 },
    ratio: 6.6,
  },
  {
    id: 'hoy',
    when: '2026',
    title: 'Hoy: demostrar juntos',
    story:
      'Hoy, matemáticas y matemáticos de todo el mundo colaboran en línea y verifican demostraciones con asistentes de prueba como Lean, en proyectos donde participan personas y programas. Pero la pregunta de fondo sigue siendo la del hueso de Ishango: ¿cuántos hay, y por qué? Mira la luna: el viaje vuelve a empezar.',
    people: 'Un club de matemáticas en una azotea',
    alt: 'Azotea de noche en una ciudad actual. Unos jóvenes miran la luna llena con un telescopio, otros escriben una demostración en Lean en un portátil y en una pizarra; hay plantas, guirnaldas de luces y la ciudad iluminada al fondo.',
    portal: { x: 0, y: -260, r: 140 },
    ratio: 5.5,
  },
];

export const LINKS = ERAS.map((e) => ({ px: e.portal.x, py: e.portal.y, k: e.ratio }));
