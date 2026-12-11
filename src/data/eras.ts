/**
 * The story: twenty drawings, each one inside the last. Dates and claims were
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
  /** Portal centre in scene units, and the zoom ratio into the next drawing. */
  portal: { x: number; y: number };
  ratio: number;
  /**
   * How the camera's path bows sideways on the way in, as a share of the screen's
   * short side. Unset: a gentle arc across the line to the portal, turning to the
   * other side from one drawing to the next, so the journey snakes.
   */
  bow?: [number, number];
  /**
   * Where a narrow (portrait) screen centres the drawing at rest, along x in its
   * units, so the people in it stay in view. Only screens narrower than 16:9 use
   * it, in proportion to how much they cut off. It must keep the view inside the
   * portal of the drawing before (camera.test.ts checks it).
   */
  look?: number;
}

export const ERAS: readonly Era[] = [
  {
    id: 'ishango',
    when: 'Hace unos 20.000 años',
    title: 'Lago Eduardo: el hueso de Ishango',
    story:
      'A orillas del lago Eduardo, en el centro de África, alguien talló grupos de muescas en un hueso de babuino. Es uno de los objetos de conteo más antiguos que conocemos. Hay quien ve en sus columnas 11, 13, 17 y 19, los primos entre 10 y 20; la mayoría de especialistas cree que es una coincidencia o un calendario lunar.',
    people: 'Pescadores y talladores del Paleolítico superior',
    alt: 'Atardecer en el lago Eduardo, visto desde un abrigo de roca con manos pintadas y grupos de muescas en la pared. Un tallador marca un hueso junto al fuego, un niño cuenta con los dedos y un pescador vuelve con su captura; en el lago hay hipopótamos y una canoa, y al fondo humean los volcanes bajo la luna.',
    portal: { x: 60, y: -120 },
    ratio: 6,
    look: -40,
  },
  {
    id: 'babilonia',
    when: 'c. 1800 a. C.',
    title: 'Babilonia: la escuela de escribas',
    story:
      'En las escuelas de escribas se calculaba en base 60, y de ahí vienen nuestros 60 minutos y 360 grados. La tablilla YBC 7289 muestra un cuadrado con sus diagonales y una aproximación de la raíz de 2 con un error menor que una millonésima. La tablilla Plimpton 322 da, fila por fila, el lado corto y la diagonal de triángulos rectángulos, como 119 y 169 (el otro lado es 120), más de mil años antes de Pitágoras.',
    people: 'Escribas y aprendices de la época paleobabilónica',
    alt: 'Patio de una escuela de escribas junto al Éufrates, con un zigurat al fondo. Un maestro señala una gran tablilla de arcilla con las filas de Plimpton 322 escritas en cuñas; una aprendiz sostiene la tablilla redonda YBC 7289 y un niño copia signos; hay palmeras y tablillas secándose al sol.',
    portal: { x: 0, y: -140 },
    ratio: 6,
    look: -80,
  },
  {
    id: 'egipto',
    when: 'c. 1550 a. C.',
    title: 'Egipto: el papiro de Ahmes',
    story:
      'El escriba Ahmes copió el papiro que hoy llamamos Rhind: más de 80 problemas de fracciones, repartos de pan, áreas y volúmenes. Para el área del círculo usaba un valor equivalente a π ≈ 3,16. Tras cada crecida del Nilo había que volver a medir los campos con cuerdas anudadas.',
    people: 'El escriba Ahmes y agrimensores',
    alt: 'Puerta de un templo a orillas del Nilo, con el sol alado en el dintel y puertas de cedro. En las torres están tallados en jeroglíficos los números del problema 79 del papiro: 7 casas, 49 gatos, 343 ratones y 2401 espigas. El escriba Ahmes escribe sentado; detrás, un cigoñal saca agua del río, y hay palmeras, papiros, panes y un gato.',
    portal: { x: 70, y: -130 },
    ratio: 6,
    look: -230,
  },
  {
    id: 'alejandria',
    when: 'c. 300 a. C.',
    title: 'Alejandría: los Elementos de Euclides',
    story:
      'En Alejandría, Euclides reunió la geometría de su tiempo en los Elementos: trece libros que parten de definiciones y postulados y lo demuestran todo paso a paso. Allí está la prueba de que hay infinitos números primos. Fue libro de texto durante más de dos mil años.',
    people: 'Euclides y sus estudiantes',
    alt: 'Patio de columnas en Alejandría; al fondo, el faro todavía en obra, con andamios y una grúa. Sobre una tabla de arena está trazada la primera proposición de los Elementos: un triángulo equilátero construido con dos círculos, con el enunciado en griego. Euclides sostiene un compás, un estudiante lee un rollo y otro más pequeño escucha; en primer plano hay un ábaco de piedras.',
    portal: { x: 0, y: -60 },
    ratio: 6.5,
    look: 250,
  },
  {
    id: 'siracusa',
    when: 'c. 250 a. C.',
    title: 'Siracusa: Arquímedes y el círculo',
    story:
      'En Siracusa, Arquímedes encerró el círculo entre dos polígonos, uno dentro y otro fuera, y fue doblando sus lados de 6 a 96. Así probó que π está entre 3 + 10/71 y 3 + 1/7, es decir, entre 3,1408 y 3,1429. También se le atribuye el tornillo que sube el agua al girar.',
    people: 'Arquímedes y un niño de Siracusa',
    alt: 'Patio junto al puerto de Siracusa, con el templo de Atenea en la isla de Ortigia al fondo. En la arena hay un gran círculo con un hexágono dentro y otro fuera, y la cuenta 3 + 10/71 < π < 3 + 1/7. Arquímedes lo señala con una vara; un niño gira la manivela de un tornillo que sube agua de un canal a una pila; hay barcos en el puerto, un olivo, ánforas y un cesto de higos.',
    portal: { x: 0, y: 40 },
    ratio: 6.5,
    look: 200,
  },
  {
    id: 'wei',
    when: '263',
    title: 'Reino de Wei: Liu Hui y el círculo',
    story:
      'En el reino de Wei, Liu Hui comentó los Nueve capítulos del arte matemático. Para medir el círculo le inscribió polígonos con cada vez más lados: con 96 y 192 obtuvo 3,14. Un pasaje del comentario lo lleva hasta 3072 lados y da 3,1416, aunque hay quien lo atribuye a Zu Chongzhi, dos siglos después. Calculaba con varillas sobre un tablero, rojas para los números positivos y negras para los negativos, y dejaba vacío el lugar del cero.',
    people: 'Liu Hui y un alumno',
    alt: 'Pabellón de columnas rojas entre bambúes, con montañas en la niebla. Sobre un pie lacado descansa un espejo redondo de bronce con el dibujo TLV. Liu Hui, sentado a una mesa baja, tiene delante tablillas de bambú atadas con cordel con un círculo y su polígono, una piedra de tinta y un pincel; un alumno forma 3072 con varillas rojas en un tablero, con un hueco en el lugar de las centenas, y al lado hay un haz de varillas rojas y negras. En primer plano humea un incensario en forma de montaña.',
    portal: { x: 0, y: -110 },
    ratio: 6.5,
    look: 200,
  },
  {
    id: 'india',
    when: '628',
    title: 'India: Brahmagupta y el cero',
    story:
      'En su Brahmasphutasiddhanta, Brahmagupta trató el cero como un número con reglas propias: a + 0 = a y a · 0 = 0. También explicó cómo operar con «deudas» y «fortunas», es decir, negativos y positivos. Se equivocó en una cosa: dijo que 0 / 0 = 0, algo que hoy no aceptamos.',
    people: 'Brahmagupta y sus alumnos',
    alt: 'Templo de piedra rojiza con una torre curva en el norte de la India. Por la puerta se ve el santuario a oscuras, donde catorce lámparas de aceite forman un cero. Brahmagupta escribe reglas como a + 0 = a ante sus alumnos; hay un baniano, un pavo real, guirnaldas de caléndulas y un kolam dibujado en el suelo.',
    portal: { x: 0, y: -100 },
    ratio: 6,
    look: -180,
  },
  {
    id: 'copan',
    when: 'c. 750',
    title: 'Copán: el cero maya',
    story:
      'En Copán, en la actual Honduras, los escribas mayas escribían los números con puntos (uno), barras (cinco) y una concha para el cero, en un sistema posicional basado en el 20. Ese cero nació en Mesoamérica sin contacto con la India: la Cuenta Larga ya se usaba antes de los mayas, y ellos dieron al cero su propio signo y lo usaron al calcular. En las estelas anotaban fechas de esa cuenta, como 9.16.0.0.0, que cae hacia el año 751 (en esas fechas el tercer lugar valía 18 veintenas, no 20).',
    people: 'Un escriba maya y su aprendiz',
    alt: 'Plaza de Copán con la Escalinata de los Jeroglíficos, una estela tallada y la selva al fondo, con un templo rojo entre los árboles y guacamayas rojas. En el muro de estuco rojo hay pintada una gran concha, el signo del cero. Un escriba pinta números de puntos y barras (0, 1, 5, 13 y 19) en un códice plegado de papel de corteza, con un tintero de caracola, y lo mira un aprendiz; la estela lleva la fecha 9.16.0.0.0 y humea un incensario. En primer plano hay un vaso pintado y una cesta de cacao.',
    portal: { x: 0, y: -120 },
    ratio: 6.5,
    look: -140,
  },
  {
    id: 'bagdad',
    when: 'c. 820',
    title: 'Bagdad: Al-Juarismi y el álgebra',
    story:
      'En la Casa de la Sabiduría de Bagdad, Al-Juarismi escribió un libro para resolver ecuaciones «completando y equilibrando». De la palabra al-jabr viene «álgebra», y de su nombre latinizado viene «algoritmo». Sus libros llevaron a Europa las cifras indias que hoy usamos.',
    people: 'Al-Juarismi y estudiosos de la Casa de la Sabiduría',
    alt: 'Biblioteca de la Casa de la Sabiduría con arcos apuntados de ladrillo y estuco tallado. El arco central está cerrado por una celosía con una estrella de ocho puntas y por los laterales se ve el Tigris de noche. Al-Juarismi escribe x² + 10x = 39 junto a una balanza, un astrónomo sostiene un astrolabio, un alumno escucha sentado y en primer plano hay una fuente.',
    portal: { x: 0, y: -90 },
    ratio: 6.5,
    look: 330,
  },
  {
    id: 'pisa',
    when: '1202',
    title: 'Pisa: Fibonacci y los conejos',
    story:
      'Leonardo de Pisa, Fibonacci, aprendió las cifras indoarábigas en el norte de África y las explicó en el Liber Abaci para los mercaderes. Allí planteó el problema de los conejos que da 1, 1, 2, 3, 5, 8, 13... La torre de Pisa estaba entonces a medio construir y su obra, detenida.',
    people: 'Fibonacci y mercaderes',
    alt: 'Puerto de Pisa con la catedral y la torre a medio construir. Un Liber Abaci gigante está abierto sobre un atril: en una página, las nueve cifras indias y el cero; en la otra, el problema de los conejos con su árbol de parejas y la lista 1, 2, 3, 5... 377. Fibonacci lo señala ante un mercader y una niña; hay un corral de conejos, una mesa de cuentas y un gato.',
    portal: { x: 20, y: -80 },
    ratio: 6.5,
    look: 150,
  },
  {
    id: 'descartes',
    when: '1637',
    title: 'Países Bajos: Descartes y las curvas',
    story:
      'Descartes vivía en los Países Bajos cuando publicó en Leiden La Géométrie, un apéndice de su Discurso del método: en ella las curvas se describen con ecuaciones y las ecuaciones se resuelven con curvas. Fermat llegó a la misma idea por su cuenta hacia 1636. Los ejes perpendiculares que hoy llamamos cartesianos llegaron después, y lo de la mosca en el techo es una leyenda.',
    people: 'René Descartes',
    alt: 'Habitación holandesa con suelo de baldosas, azulejos de Delft y un mapa en la pared. Por una ventana emplomada de cristales cuadrados se ven un canal y un molino. Descartes escribe junto a una vela, con La Géométrie abierta por una curva y sus rectas; hay un arcón con mapas enrollados y un globo, y una mosca da vueltas por el techo.',
    portal: { x: 120, y: -150 },
    ratio: 6.5,
    look: -120,
  },
  {
    id: 'newton',
    when: '1666',
    title: 'Woolsthorpe: Newton y la luz',
    story:
      'Con Cambridge cerrada por la peste, el joven Isaac Newton trabajó en la granja de su familia. Allí desarrolló su método de las fluxiones, el cálculo, y empezó a separar la luz blanca en colores con prismas. Leibniz llegó al cálculo por su cuenta hacia 1675 y lo publicó primero, en 1684. Lo de la manzana es una anécdota que Newton contó de mayor.',
    people: 'Isaac Newton',
    alt: 'Habitación de Newton en Woolsthorpe. La ventana tiene las contraventanas cerradas salvo un agujero redondo; el rayo de sol cruza el cuarto, atraviesa un prisma y pinta los colores en la pared. Newton, sentado, observa los colores pensativo y a veces señala el prisma; en la mesa arde una vela; por otra ventana se ve el manzano, arde la chimenea, duerme un gato y en primer plano hay lentes, un segundo prisma y una pila de libros.',
    portal: { x: -120, y: -130 },
    ratio: 7,
    look: 250,
  },
  {
    id: 'euler',
    when: '1736',
    title: 'Königsberg: los siete puentes',
    story:
      'Los vecinos de Königsberg se preguntaban si se podía pasear cruzando cada uno de sus siete puentes una sola vez. Leonhard Euler, desde San Petersburgo, demostró que no: basta contar cuántos puentes llegan a cada zona de tierra. Euler razonó sobre un mapa, sin dibujar ningún grafo, pero así nació la teoría de grafos: el dibujo de puntos y líneas llegó un siglo y medio después.',
    people: 'Vecinos de Königsberg y, en su artículo, Leonhard Euler',
    alt: 'Königsberg desde una terraza: el río Pregel rodea la isla del Kneiphof, con la catedral y la universidad, y siete puentes marcados de la a a la g por los que pasea la gente. En la terraza unos vecinos discuten el problema y sobre un escritorio está el artículo de Euler, con su mapa: las zonas de tierra A, B, C y D, los puentes de la a a la g y su cuenta de puentes por zona.',
    portal: { x: -40, y: -40 },
    ratio: 6.5,
    look: 180,
  },
  {
    id: 'lovelace',
    when: '1843',
    title: 'Londres: Ada Lovelace',
    story:
      'Ada Lovelace tradujo un artículo sobre la Máquina Analítica de Charles Babbage y añadió notas tres veces más largas. En la nota G describió paso a paso cómo calcular números de Bernoulli: se considera el primer programa publicado. También intuyó que una máquina así podría trabajar con símbolos y música, no solo con números.',
    people: 'Ada Lovelace y Charles Babbage',
    alt: 'Salón victoriano con papel pintado. En la pared gira una gran rueda de latón con dientes, y al lado cuelga el retrato de Jacquard tejido en seda con tarjetas perforadas. Ada Lovelace escribe la nota G, con B₇ = −1/30; Babbage gira la manivela de un fragmento de su máquina; hay tarjetas perforadas, un gato y lluvia de Londres en la ventana.',
    portal: { x: 0, y: -100 },
    ratio: 6.5,
    look: -280,
  },
  {
    id: 'cantor',
    when: '1874',
    title: 'Halle: Cantor y los infinitos',
    story:
      'En Halle, Georg Cantor publicó en 1874 que los números reales no se pueden poner en una lista: siempre queda alguno fuera. Así hay infinitos de distinto tamaño, y hay más reales que naturales. Su famoso argumento diagonal llegó en 1891. Muchos rechazaron sus ideas, pero Hilbert diría que nadie nos echará del paraíso que Cantor creó.',
    people: 'Georg Cantor',
    alt: 'Estudio de Cantor en Halle, con papel pintado verde y un espejo ovalado dorado en el que la habitación se repite hacia dentro, como entre dos espejos enfrentados. Cantor dibuja en un cuaderno intervalos encajados, uno dentro de otro, sobre una recta, junto a una pila de números de la revista de Crelle y una lámpara de aceite; por la ventana se ven las cuatro torres de la iglesia del mercado y un reloj de péndulo marca el tiempo.',
    portal: { x: -60, y: -120 },
    ratio: 6.5,
    look: 200,
  },
  {
    id: 'noether',
    when: '1918',
    title: 'Gotinga: Emmy Noether',
    story:
      'En Gotinga, la ciudad de Gauss y Riemann, Emmy Noether demostró que cada simetría de las leyes físicas va unida a una cantidad que se conserva: la energía, el momento, el giro. A las mujeres no se les permitía ser profesoras y durante años dio sus clases bajo el nombre de David Hilbert. Después transformó el álgebra abstracta.',
    people: 'Emmy Noether y sus estudiantes',
    alt: 'Aula de Gotinga con una gran pizarra: a un lado, simetrías (tiempo, traslación, rotación) y al otro lo que conservan (energía, momento, momento angular). Emmy Noether señala con la tiza un cuadrado dibujado con una esfera dentro; sus estudiantes, de espaldas, toman apuntes, y por la ventana se ven las torres de la iglesia de San Juan.',
    portal: { x: -30, y: -120 },
    ratio: 6.5,
    look: 60,
  },
  {
    id: 'godel',
    when: '1931',
    title: 'Viena: Gödel y la incompletitud',
    story:
      'En Viena, Kurt Gödel demostró a los 24 años que todo sistema de axiomas coherente que contenga la aritmética, y cuyos axiomas se puedan reconocer de forma mecánica, deja afirmaciones verdaderas que no puede demostrar ni refutar. Lo consiguió convirtiendo las fórmulas en números, y se lo contó por primera vez a sus amigos en el Café Reichsrat, en agosto de 1930. Cinco años después, Church y Turing mostraron que tampoco existe un método mecánico que decida qué enunciados de la lógica se pueden demostrar.',
    people: 'Kurt Gödel en un café vienés',
    alt: 'Mesa de mármol de un café de Viena vista desde arriba: una taza de café con espuma, un azucarero, un vaso de agua en su bandejita de plata, la Neue Freie Presse en su soporte de madera y el cuaderno de Gödel, donde su mano escribe con lápiz junto al título de su artículo y la fórmula «17 Gen r». Al fondo hay sillas de madera curvada, un camarero con bandeja y gente leyendo junto a las ventanas.',
    portal: { x: 0, y: 40 },
    ratio: 6.5,
  },
  {
    id: 'turing',
    when: '1936 · 1940',
    title: 'Bletchley Park: Alan Turing',
    story:
      'En 1936 Alan Turing imaginó una máquina con una cinta infinita que puede calcular todo lo calculable, y probó que hay preguntas que ninguna máquina puede decidir. En la guerra, en Bletchley Park, diseñó la Bombe, mejorada por Gordon Welchman, que ayudaba a descifrar los mensajes Enigma. Allí trabajaban miles de personas, la mayoría mujeres.',
    people: 'Alan Turing y el equipo de Bletchley Park',
    alt: 'Barracón de Bletchley Park. A lo ancho de la pared corre una cinta de papel dividida en casillas con ceros y unos, y un cabezal de lectura en el estado q₃ lee la casilla central. A un lado, la Bombe con sus tambores de colores girando y una operadora; Alan Turing toma notas; hay una bicicleta, la taza encadenada al radiador, una Enigma sobre la mesa y ventanas con cinta antiexplosión que dan a la mansión.',
    portal: { x: 0, y: -100 },
    ratio: 6.5,
    look: 30,
  },
  {
    id: 'mandelbrot',
    when: '1980',
    title: 'Nueva York: Mandelbrot y los fractales',
    story:
      'En el centro de investigación de IBM, Benoît Mandelbrot usó ordenadores para estudiar el conjunto que hoy lleva su nombre (Brooks y Matelski lo habían esbozado en 1978): una sola regla, z → z² + c, que da formas infinitamente complejas. En 1975 había acuñado la palabra «fractal» para costas, nubes y helechos que se parecen a sí mismos a cualquier escala.',
    people: 'Benoît Mandelbrot y un equipo de IBM',
    alt: 'Laboratorio de IBM en Yorktown Heights, con paredes de piedra. De la pared cuelga un enorme conjunto de Mandelbrot impreso en papel continuo, con la fórmula z → z² + c, y al lado una ampliación de su aguja que muestra una copia diminuta del conjunto. Mandelbrot lo señala junto a un terminal y una unidad de cinta; una niña mira un helecho con una lupa y en la mesa hay un romanesco.',
    portal: { x: 0, y: -80 },
    ratio: 7,
    look: 120,
  },
  {
    id: 'hoy',
    when: '2026',
    title: 'Hoy: demostrar juntos',
    story:
      'Hoy, matemáticas y matemáticos de todo el mundo colaboran en línea y verifican demostraciones con asistentes de prueba como Lean, en proyectos donde participan personas y programas. Pero la pregunta de fondo sigue siendo la del hueso de Ishango: ¿cuántos hay, y por qué? Mira la luna: el viaje vuelve a empezar.',
    people: 'Un club de matemáticas en una azotea',
    alt: 'Azotea de noche en una ciudad actual, bajo una luna llena enorme y guirnaldas de luces. Una niña mira la luna por un telescopio y una amiga revisa en un portátil una demostración en Lean; en una pizarra pone «11, 13, 17, 19... ¿infinitos? Euclides: sí». Sobre una manta hay un cuaderno con muescas, como el hueso de Ishango, y una caja de pizza con π.',
    portal: { x: 0, y: -200 },
    ratio: 6,
    look: -60,
  },
];

/** Size of the default sideways arc of the camera's path. */
const BOW = 0.045;

function defaultBow(e: Era, i: number): [number, number] {
  const { x, y } = e.portal;
  const l = Math.hypot(x, y);
  // across the line from the middle to the portal; across the screen when the portal is in the middle
  const [nx, ny] = l > 20 ? [-y / l, x / l] : [1, 0];
  const side = i % 2 === 0 ? 1 : -1;
  return [nx * BOW * side, ny * BOW * side * 0.6];
}

export const LINKS = ERAS.map((e, i) => ({
  px: e.portal.x,
  py: e.portal.y,
  k: e.ratio,
  bow: e.bow ?? defaultBow(e, i),
  look: [e.look ?? 0, ERAS[(i + 1) % ERAS.length].look ?? 0] as [number, number],
}));
