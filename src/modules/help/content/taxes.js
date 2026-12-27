/** Guías del módulo de impuestos */
export const taxGuides = [
  {
    id: "configurar-impuestos",
    title: "Configurar los impuestos",
    summary:
      "Los tipos de impuesto y, por tienda, los salarios que se declaran, los gastos fijos y las exenciones.",
    routes: ["/taxes/settings"],
    before: [
      "Lo usan Principal (en las tiendas de su empresa) y Super. Los tipos de impuesto valen para todos los negocios: solo Super los cambia.",
      "Los trabajadores tienen que estar dados de alta en la tienda (Nómina › Trabajadores).",
    ],
    steps: [
      {
        text: "En Configuración › Impuestos, pestaña «Tipos de impuesto», revisa los impuestos y su «Tipo vigente». Con el lápiz se cambian; cuando cambie la ley, añade un tipo nuevo con su fecha («Añadir tipo con otra fecha») en lugar de cambiar el anterior.",
        path: "/taxes/settings",
      },
      {
        text: "En «Salarios» elige la «Tienda» y pulsa «Añadir salario»: elige el trabajador y escribe su «Salario mensual». Con el lápiz se edita y con «−» se quita.",
      },
      {
        text: "En «Gastos fijos» añade los gastos de la tienda: «Mensual» (alquiler, electricidad…) entre dos fechas, o «Puntual» en una fecha. Marca «Deducible en utilidades» si se puede restar.",
      },
      {
        text: "En «Exenciones» añade los impuestos que la tienda no paga y entre qué fechas, como la contribución territorial en los primeros años de actividad.",
      },
    ],
    notes: [
      "Los tipos que vienen cargados son los de una MIPYME según la Resolución 306/2023 y la Ley 113. El sistema tributario cambia a menudo: comprueba los vigentes en la Gaceta Oficial o en la ONAT.",
      "Un salario o un gasto mensual que empieza o termina a mitad de mes cuenta solo sus días.",
      "Cambiar la configuración no toca las liquidaciones ya guardadas.",
    ],
    related: ["calcular-impuestos", "configurar-declaracion"],
  },
  {
    id: "calcular-impuestos",
    title: "Calcular los impuestos de un periodo",
    summary:
      "Lo que paga la empresa y lo retenido a los trabajadores en un mes, trimestre, año o entre dos fechas, de una tienda o de todo el negocio.",
    routes: ["/taxes/calculation"],
    before: [
      "Las ventas salen de las declaraciones guardadas en Ventas › Declaración: guarda todos los días del periodo.",
      "Los salarios, gastos fijos y exenciones salen de Configuración › Impuestos.",
    ],
    steps: [
      {
        text: "En Ventas › Impuestos elige «Una tienda» o «Todo el negocio» y el periodo: «Mes», «Trimestre», «Año» o «Fechas».",
        path: "/taxes/calculation",
      },
      {
        text: "Revisa los avisos: días sin declaración guardada, tipos sin vigencia, productos sin precio de coste…",
      },
      {
        text: "Arriba se ve lo que paga la empresa y lo retenido a los trabajadores. Debajo, cada impuesto con su base y su tipo, el cálculo de la utilidad y la retención de cada trabajador.",
      },
      {
        text: "Pulsa «Exportar a Excel» o «Imprimir o guardar PDF» si hace falta, y «Guardar liquidación» para guardar una copia del cálculo.",
      },
      {
        text: "En «Liquidaciones guardadas» se ven las del año: el ojo las abre, el candado las bloquea (ya no se pueden eliminar) y la papelera las elimina.",
      },
    ],
    notes: [
      "Utilidad = ventas declaradas − coste de lo declarado − salarios − tributos deducibles − gastos fijos deducibles. Si sale pérdida, no se paga.",
      "Guarda la liquidación de cada trimestre: al calcular el año completo se restan como pagos a cuenta del impuesto sobre utilidades.",
      "En «Todo el negocio» las pérdidas de una tienda compensan las ganancias de otra; la utilidad de una tienda exenta no se grava.",
      "El coste de lo declarado se guarda al declarar cada día. En las declaraciones guardadas antes de esto se usa el precio de coste actual del producto, y sale un aviso.",
      "Solo Super puede desbloquear una liquidación.",
    ],
    related: ["configurar-impuestos", "declaracion-dia"],
  },
];
