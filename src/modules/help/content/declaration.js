/** Guías de la declaración fiscal y la reposición */
export const declarationGuides = [
  {
    id: "configurar-declaracion",
    title: "Configurar la declaración de una tienda",
    summary:
      "Qué porcentaje de las ventas del día se declara, desde qué día, con qué tarjetas fiscales y qué inventarios participan.",
    routes: ["/declaration/settings"],
    before: [
      "Lo usan Principal (en las tiendas de su empresa) y Super.",
      "Las tarjetas fiscales tienen que estar en Ventas › Tarjetas para transferencias y poder usarse en la tienda.",
    ],
    steps: [
      {
        text: "En Configuración › Declaración elige la «Tienda».",
        path: "/declaration/settings",
      },
      {
        text: "Activa «Declaración activa» y escribe el «Porcentaje a declarar» del total de ventas del día.",
      },
      {
        text: "Elige la «Fecha de inicio»: el primer día que se declara. Ponla el día en que los inventarios estén cuadrados con lo declarado.",
      },
      {
        text: "En «Tarjetas fiscales» marca la tarjeta o las tarjetas cuyas transferencias se declaran.",
      },
      {
        text: "En «Inventarios de venta» desmarca «Participa» en los productos que no se declaran, y «Se puede reponer» en los que no es posible reponer.",
      },
      { text: "Pulsa «Guardar configuración»." },
    ],
    notes: [
      "La fecha de inicio marca desde cuándo se cuenta lo que hay que reponer y desde cuándo se compensan los días. Cambiarla no borra nada: solo cambia qué declaraciones cuentan.",
      "Un inventario que no participa no se declara ni se repone. Si una venta a tarjeta fiscal lo lleva, se cambia por otros productos vendidos en efectivo.",
      "Un inventario que no se puede reponer se declara completo todos los días, aunque se haya vendido por transferencia a una tarjeta no fiscal.",
    ],
    related: ["declaracion-dia", "reposicion"],
  },
  {
    id: "declaracion-dia",
    title: "Declaración del día",
    summary:
      "Qué ventas del día se declaran, en CUP, para llegar al porcentaje configurado de la tienda.",
    routes: ["/declaration/days"],
    before: [
      "La tienda tiene que tener la declaración configurada y activa (Configuración › Declaración).",
    ],
    steps: [
      {
        text: "En Ventas › Declaración elige la «Tienda» y el «Día».",
        path: "/declaration/days",
      },
      {
        text: "Arriba salen las «Ventas del día», el «Objetivo» (el porcentaje, con lo que se compensa de días anteriores del mes), lo «Declarado» y cuánto es por transferencia fiscal y en efectivo.",
      },
      {
        text: "Revisa los avisos: por ejemplo, si las transferencias a tarjetas fiscales pasan del porcentaje.",
      },
      {
        text: "Debajo van las ventas declaradas con sus productos. Para ajustar a mano, «Añadir» una venta en «Ventas sin declarar» o «No usar» una venta de efectivo elegida para llegar al objetivo.",
      },
      {
        text: "Pulsa «Exportar a Excel» o «Imprimir o guardar PDF» si hace falta, y «Guardar declaración». Queda en «Declaraciones guardadas».",
      },
    ],
    notes: [
      "Las ventas a tarjetas fiscales se declaran siempre completas. Se completa con ventas en efectivo hasta quedar lo más cerca posible del objetivo; las ventas a tarjetas no fiscales no se declaran, salvo los productos que no se pueden reponer.",
      "Si una venta a tarjeta fiscal lleva productos que no participan, se cambian por productos de otras ventas en efectivo con el menor sobrante posible; lo que pasa de la transferencia se declara como efectivo de esa venta.",
      "Las ventas en otras monedas se pasan a CUP con la tasa de cambio que tenía la moneda al terminar el día.",
      "Si un día se declara de más o de menos, los días siguientes del mismo mes se ajustan para compensar.",
      "Si no se guarda, el sistema guarda la declaración sola después de las 12 de la noche con la nota «Declaración guardada automáticamente».",
      "Una declaración guardada es una copia: para repetirla, elimínala desde «Declaraciones guardadas».",
    ],
    related: ["configurar-declaracion", "reposicion", "apertura-cierre"],
  },
  {
    id: "reposicion",
    title: "Reposición al almacén",
    summary:
      "Cuánto de cada producto hay que volver a meter en el almacén para que los inventarios cuadren con lo declarado.",
    routes: ["/declaration/replenishment"],
    before: [
      "La tienda tiene que tener la declaración configurada y declaraciones guardadas.",
      "Para reponer un producto, la tienda necesita un almacén de ese producto (Inventario › Inventarios).",
    ],
    steps: [
      {
        text: "En Inventario › Reposición elige la «Tienda». Con «Solo lo pendiente» se ven solo los productos con algo por reponer.",
        path: "/declaration/replenishment",
      },
      {
        text: "Cada fila dice lo «Vendido» y lo «Declarado» desde la fecha de inicio, lo «Repuesto», lo «Pendiente» y en cuánto «Debe quedar» el almacén.",
      },
      {
        text: "Al recibir la mercancía, pulsa «Reponer», elige el «Almacén», la «Cantidad» y una «Nota» (la factura, por ejemplo) y pulsa «Registrar entrada».",
      },
    ],
    notes: [
      "Registrar una reposición crea una entrada en el almacén con el motivo «Reposición por declaración», que se ve en Inventario › Movimientos.",
      "Los productos que no participan en la declaración no salen. Los que no se pueden reponer se declaran completos y no tienen nada pendiente.",
    ],
    related: ["declaracion-dia", "configurar-declaracion"],
  },
];
