/** Guías de ventas, cobros, devoluciones y clientes */
export const salesGuides = [
  {
    id: "venta-integrada",
    title: "Vender desde la Venta Integrada",
    summary:
      "La forma habitual de vender: eliges los productos, cobras en el momento y entregas el ticket.",
    routes: ["/sales/integrated-sale"],
    before: [
      "Tu usuario tiene que tener una oficina (la tienda donde vendes) y estar vinculado a un trabajador en Nómina › Trabajadores.",
      "Los productos deben tener precio en alguna moneda activa y existencias en su «Inventario de venta» de esa oficina. Los que no lo tienen, o lo tienen a cero, no aparecen.",
    ],
    steps: [
      {
        text: "Abre la Venta Integrada. A la izquierda está el catálogo de la tienda y a la derecha el ticket («Venta actual»).",
        path: "/sales/integrated-sale",
      },
      {
        text: "Busca por nombre, código o código de barras con «Buscar o escanear producto», o filtra por categoría. Cada toque en una tarjeta suma una unidad; la tarjeta indica cuántas quedan («Quedan N», «Agotado»).",
      },
      {
        text: "En el ticket, ajusta las cantidades con + y − o quita una línea con la X. Las líneas marcadas en rojo (sin existencias, por debajo del mínimo...) hay que corregirlas antes de cobrar.",
      },
      {
        text: "Opcional: elige el cliente (sin cliente, la venta es de un «Cliente ocasional»), los publicistas y, si se entrega a domicilio, activa «Lleva mensajería».",
      },
      {
        text: "Si tienes mando, comprueba el vendedor en «Selecciona el vendedor». Un agente siempre vende a su nombre.",
      },
      {
        text: "Pulsa «Cobrar». En «Cobrar venta» indica lo recibido (en una o varias monedas) y pulsa «Confirmar cobro».",
      },
      {
        text: "En «Venta cobrada» se ve el cambio a devolver. Pulsa «Imprimir ticket» si hace falta y después «Nueva venta».",
      },
    ],
    notes: [
      "Si «Cobrar» está desactivado, debajo se indica el motivo (falta el vendedor, productos sin moneda común...).",
      "Con «Lleva mensajería» el botón pasa a «Añadir a mensajería»: la venta no se cobra ahora, queda reservada en Mensajerías.",
      "El ticket se imprime desde «Venta cobrada» o, más tarde, desde el listado de ventas (botón de la impresora en cada fila) o desde la ficha de la venta con «Imprimir vale». Para imprimir hace falta QZ Tray abierto en el equipo.",
      "Si sale «Stock insuficiente», otro vendedor se llevó el producto mientras tanto: el catálogo se recarga solo; revisa las cantidades.",
      "Si quieres reservar los productos y cobrar más tarde, usa «Guardar borrador» en lugar de «Cobrar».",
      "Con el escáner de mano: pasa el código y el producto se suma solo, esté o no el cursor en el buscador. Si no se encuentra, el código leído queda escrito en el buscador. El producto necesita su «Código de barras o QR» en Inventario › Productos.",
    ],
    related: ["cobro-varias-monedas", "borradores", "ventas-en-espera", "mensajeria"],
  },
  {
    id: "cobro-varias-monedas",
    title: "Cobrar en una o varias monedas",
    summary:
      "Cómo se reparte un cobro entre monedas y formas de pago y cómo se calcula el cambio.",
    routes: ["/sales/integrated-sale", "/sales/sales"],
    steps: [
      {
        text: "En «Cobrar venta» arriba aparece el «Total a cobrar» y su equivalente en las otras monedas posibles.",
      },
      {
        text: "El primer pago viene con el importe exacto, en «Efectivo» y en la moneda de la venta. Cambia el importe, la moneda o la forma de pago («Efectivo», «Tarjeta», «Transferencia», «Otro») si hace falta.",
      },
      {
        text: "Para cobrar en efectivo con cambio, pincha en el importe: se vacía y escribes lo que entrega el cliente. El «Cambio a devolver» se ve mientras escribes. Si sales sin escribir nada, vuelve el importe que había.",
      },
      {
        text: "Para pagar una parte en otra moneda, pulsa «Añadir otro pago»: llega ya con lo que falta. El botón «=» de un pago pone justo lo que falta.",
      },
      {
        text: "Abajo se indica «Falta por cobrar», «Cambio a devolver» o «Importe exacto». «Confirmar cobro» se activa cuando no falta nada.",
      },
    ],
    notes: [
      "Cada pago cubre la parte que le corresponde según el precio del producto en esa moneda, así que se puede cobrar parte en CUP y parte en USD.",
      "Solo se ofrecen las monedas que aceptan todos los productos del carrito.",
      "El cambio se calcula en la moneda de la venta.",
      "Si sale «No hay tasa de cambio configurada», falta la tasa de esa moneda en Nomencladores › Monedas.",
      "Un pago por «Transferencia» pide la tarjeta a la que transfiere el cliente: cada tarjeta es un botón con sus últimos cuatro dígitos y el titular; si la tienda solo tiene una, ya viene elegida. Debajo se puede anotar el «Nº de la transferencia» que sale en la confirmación del cliente, para buscarla en el cierre.",
      "Antes de «Confirmar cobro» se ve un resumen de cada pago, con su color: verde el efectivo, azul la transferencia con su tarjeta. Revísalo antes de confirmar.",
      "Si después se ve que la forma de pago o la tarjeta no era la correcta, se corrige con «Corregir cobro» en Ventas › Ventas.",
    ],
    related: [
      "venta-integrada",
      "borradores",
      "tarjetas-transferencia",
      "corregir-cobro",
    ],
  },
  {
    id: "corregir-cobro",
    title: "Corregir el cobro de una venta",
    summary:
      "Cambiar la forma de pago, la tarjeta o el nº de la transferencia de una venta ya cobrada, por ejemplo una transferencia marcada como efectivo o que fue a otra tarjeta.",
    routes: ["/sales/sales"],
    before: [
      "Lo hacen Super, Principal y Administrador.",
      "No se puede en un día con las declaraciones bloqueadas (Ventas › Declaración).",
    ],
    steps: [
      {
        text: "En Ventas › Ventas pulsa «Corregir cobro» en la venta.",
        path: "/sales/sales",
      },
      {
        text: "Cambia la forma de pago y, en las transferencias, pulsa la tarjeta correcta y anota el «Nº de la transferencia» si lo tienes.",
      },
      {
        text: "Si el cliente pagó una parte en efectivo y otra por transferencia, pulsa «Dividir en otro pago» y reparte el importe. Los pagos tienen que sumar lo mismo que se cobró.",
      },
      {
        text: "Escribe el «Motivo» y pulsa «Guardar corrección».",
      },
      {
        text: "Si ese día ya tenía guardado el cierre o la declaración, pulsa «Actualizar el cierre» y «Rehacer desde el…» para que tengan en cuenta la corrección.",
      },
    ],
    notes: [
      "El total de la venta, sus productos y el cambio no cambian.",
      "Cada corrección queda en la ficha de la venta («Correcciones del cobro»): quién la hizo, cuándo, el motivo y los pagos antes y después.",
      "Rehacer la declaración rehace también los días siguientes que estén guardados, y solo lo pueden hacer Super y Principal.",
      "Una tarjeta que ya no está activa se puede mantener en la corrección si la venta ya la tenía, pero no se puede elegir para una transferencia nueva.",
    ],
    related: ["cobro-varias-monedas", "apertura-cierre", "declaracion-dia"],
  },
  {
    id: "borradores",
    title: "Guardar un borrador y cobrarlo después",
    summary:
      "Apartar productos para un cliente (quedan reservados) y cobrar la venta más tarde desde Ventas.",
    routes: ["/sales/integrated-sale", "/sales/sales"],
    steps: [
      {
        text: "En la Venta Integrada, prepara el ticket y pulsa «Guardar borrador». Los productos quedan reservados y nadie más puede venderlos.",
        path: "/sales/integrated-sale",
      },
      {
        text: "Para cobrarlo, ve a Ventas y filtra «Todos los estados» → «Borrador».",
        path: "/sales/sales",
      },
      {
        text: "En la fila del borrador pulsa el icono de cartera («Cobrar») y completa el mismo diálogo «Cobrar venta».",
      },
      {
        text: "Antes de cobrar puedes cambiar el cliente y la mensajería con el lápiz («Cliente y mensajería») o los productos con el icono de lista («Cambiar productos»).",
      },
      {
        text: "Si el cliente ya no lo quiere, pulsa «Cancelar venta»: la reserva se suelta y los productos vuelven a estar disponibles.",
      },
    ],
    notes: [
      "Un borrador con mensajería se puede guardar sin mensajero, pero no se cobra hasta asignarlo.",
      "Una venta cobrada no se cancela: se devuelve.",
      "Cambiar los productos de un borrador depende del rol: si no ves el icono «Cambiar productos» o alguno de sus botones, pídeselo a tu responsable.",
    ],
    related: ["venta-integrada", "devoluciones"],
  },
  {
    id: "ventas-en-espera",
    title: "Poner una venta en espera",
    summary:
      "Apartar un momento el ticket en curso para atender a otro cliente, sin reservar productos.",
    routes: ["/sales/integrated-sale"],
    steps: [
      {
        text: "Con productos en el ticket, pulsa «En espera» (en el ticket). El ticket queda vacío para atender a otra persona.",
        path: "/sales/integrated-sale",
      },
      {
        text: "Para retomarla, pulsa «En espera» en la cabecera (indica cuántas hay) y luego «Retomar». Si había una venta en curso, esa pasa a espera; no se pierde.",
      },
      {
        text: "Para tirar una venta apartada, pulsa la papelera («Descartar»).",
      },
    ],
    notes: [
      "Las ventas en espera solo se guardan en este navegador y este equipo: no se ven desde otro.",
      "No reservan existencias: al retomarlas se vuelve a comprobar si quedan. Para reservar, usa «Guardar borrador».",
    ],
    related: ["borradores"],
  },
  {
    id: "mensajeria",
    title: "Ventas con entrega a domicilio",
    summary:
      "Asignar un mensajero a una venta y seguir las entregas pendientes.",
    routes: ["/sales/integrated-sale", "/sales/deliveries"],
    before: [
      "Los mensajeros son trabajadores de tipo «Mensajero» de la oficina (Nómina › Trabajadores).",
    ],
    steps: [
      {
        text: "En el ticket de la Venta Integrada activa «Lleva mensajería», elige el mensajero en «Selecciona el mensajero» (puede asignarse después) y escribe la dirección en «Dirección e indicaciones de la entrega».",
        path: "/sales/integrated-sale",
      },
      {
        text: "Pulsa «Añadir a mensajería». La venta no se cobra todavía: los productos quedan reservados hasta que el mensajero entregue.",
      },
      {
        text: "En Mensajerías ves solo las ventas con entrega. Filtra por «Por cobrar», «Cobradas» o «Sin mensajero».",
        path: "/sales/deliveries",
      },
      {
        text: "Para asignar o cambiar el mensajero, pulsa el camión («Mensajería») o el lápiz en la fila. Cuando el mensajero vuelve con el dinero, cobra la venta con la cartera («Cobrar»).",
      },
    ],
    notes: [
      "Una venta con mensajería no se cobra sin mensajero.",
      "El mensajero y las indicaciones se pueden cambiar también en una venta ya cobrada; el cliente, solo en un borrador.",
    ],
    related: ["borradores", "venta-integrada"],
  },
  {
    id: "devoluciones",
    title: "Devolver una venta (total o parcial)",
    summary:
      "Cuando el cliente devuelve productos de una venta cobrada: vuelven al inventario y se restan de los ingresos.",
    routes: ["/sales/sales", "/sales/sale-details", "/sales/deliveries"],
    before: [
      "Solo se devuelven ventas «Confirmada» o «Devolución parcial».",
      "Pueden devolver los roles Super, Principal, Administrador y Gerente.",
    ],
    steps: [
      {
        text: "En Ventas, busca la venta (por número de factura o cliente) y pulsa el ojo («Ver venta y devoluciones»).",
        path: "/sales/sales",
      },
      {
        text: "Para devolverla entera, pulsa «Devolver la venta» (o «Devolver el resto» si ya hubo una devolución parcial) y confirma con «Devolver».",
      },
      {
        text: "Para devolver un solo producto, pulsa el icono de deshacer de su línea («Devolver este producto») y confirma. Se devuelve la línea entera.",
      },
      {
        text: "Las líneas devueltas quedan marcadas «Devuelto» y la venta pasa a «Devolución parcial» o «Devolución total».",
      },
    ],
    notes: [
      "Una venta cobrada no se cancela ni se elimina: siempre se devuelve.",
      "Los productos vuelven a su inventario. Si ese inventario se eliminó, entran en otro inventario activo del producto.",
      "Las comisiones de esa venta se deshacen: las pendientes se borran y las ya pagadas se compensan con un descuento en el período abierto.",
      "También puedes abrir la ficha desde Detalles de Venta con el ojo («Ver la venta»).",
    ],
    related: ["consultar-ventas"],
  },
  {
    id: "clientes",
    title: "Registrar y consultar clientes",
    summary:
      "Dar de alta clientes, ver su historial de compras y elegirlos al vender.",
    routes: ["/sales/customers", "/sales/integrated-sale"],
    steps: [
      {
        text: "En Clientes pulsa «Nuevo cliente»: «Nombre» es obligatorio; teléfono (con código del país), «Carné de identidad» y correo son opcionales. Guarda con «Guardar cliente».",
        path: "/sales/customers",
      },
      {
        text: "Con el ojo («Ver ficha y compras») ves sus datos, el «Total comprado» y su «Historial de compras».",
      },
      {
        text: "Al vender, en el ticket busca al cliente por nombre, carné o teléfono. Si no existe, el botón «Nuevo cliente» junto al buscador lo crea sin salir de la venta.",
        path: "/sales/integrated-sale",
      },
    ],
    notes: [
      "Teléfono, correo y carné no se repiten dentro de la empresa: si sale «Ya hay un cliente con...», búscalo en lugar de crearlo.",
      "Los clientes son de cada tienda (oficina).",
      "Eliminar un cliente conserva sus ventas; se puede restaurar después.",
    ],
  },
  {
    id: "consultar-ventas",
    title: "Consultar ventas y productos vendidos",
    summary:
      "Dónde buscar una venta, ver su estado y qué productos se han vendido.",
    routes: ["/sales/sales", "/sales/sale-details"],
    steps: [
      {
        text: "Ventas lista todas las ventas con su estado: «Borrador», «Confirmada», «Cancelada», «Devolución parcial» y «Devolución total». Busca por número de factura o cliente y filtra con «Todos los estados».",
        path: "/sales/sales",
      },
      {
        text: "El ojo de cada fila abre la ficha: cliente, vendedor, pagos recibidos y productos. Desde ella, o con el botón de la impresora de la fila, «Imprimir vale» imprime el ticket de esa venta.",
      },
      {
        text: "Detalles de Venta muestra una línea por producto vendido, con cantidad, precio, importe y estado («Reservado», «Vendido», «Cancelado», «Devuelto»).",
        path: "/sales/sale-details",
      },
    ],
    notes: [
      "Un agente solo ve sus propias ventas y los productos de ellas.",
      "Solo se eliminan ventas canceladas o devueltas por completo; se pueden restaurar después (rol Super).",
    ],
    related: ["devoluciones"],
  },
  {
    id: "tarjetas-transferencia",
    title: "Tarjetas para transferencias",
    summary:
      "Las tarjetas a las que los clientes pueden transferir al pagar. El cajero elige una en cada pago por transferencia.",
    routes: ["/sales/transfer-cards"],
    before: ["Las gestionan Super, Principal y Administrador."],
    steps: [
      {
        text: "En Ventas › Tarjetas para transferencias pulsa «Nueva tarjeta».",
        path: "/sales/transfer-cards",
      },
      {
        text: "Escribe el «Número», el «Titular» y el «Banco». Marca «Cuenta fiscal» si lo es.",
      },
      {
        text: "En «Dónde se usa» elige hasta qué nivel llega: sin oficina, la usan todas las oficinas de la empresa; con oficina, solo esa; con departamento o equipo, solo ellos.",
      },
      {
        text: "Pulsa «Guardar tarjeta». Desde ese momento aparece al cobrar con «Transferencia» en las tiendas donde se usa.",
      },
    ],
    notes: [
      "Desactiva una tarjeta («Activa») para que deje de ofrecerse sin borrarla.",
      "Un Administrador crea y edita las tarjetas de su oficina; las de toda la empresa solo las ve.",
      "Las ventas guardan una copia de la tarjeta: si después se edita o se elimina, las ventas anteriores no cambian.",
    ],
    related: ["cobro-varias-monedas"],
  },
  {
    id: "apertura-cierre",
    title: "Apertura y cierre del día",
    summary:
      "Contar las existencias de la tienda al empezar y al terminar el día y, al cerrar, ver lo vendido y lo cobrado en efectivo y por cada tarjeta.",
    routes: ["/sales/day-reports"],
    before: [
      "Lo usan Agente, Supervisor, Gerente, Administrador, Principal y Super, cada uno con su tienda. Principal y Super eligen la tienda.",
    ],
    steps: [
      {
        text: "En Ventas › Apertura y cierre elige el «Día», el «Momento» («Apertura» o «Cierre») y los «Inventarios»: «Inventarios de venta» (de los que descuentan las ventas) o «Almacenes».",
        path: "/sales/day-reports",
      },
      {
        text: "En la apertura sale cada inventario en orden alfabético con sus existencias al empezar el día. En el cierre de los inventarios de venta sale primero «Ventas del día» (ingresos, efectivo y transferencias por tarjeta) y la tabla va de lo más vendido a lo menos.",
      },
      {
        text: "Para contar a mano pulsa «Imprimir o guardar PDF»: la columna «Contado» sale vacía para apuntar. O escribe lo contado en «Contado» y la «Diferencia» se calcula sola (en rojo si no cuadra).",
      },
      {
        text: "Añade «Notas» si hace falta y pulsa «Guardar apertura» o «Guardar cierre». Queda en «Reportes guardados», donde se puede ver e imprimir otra vez.",
      },
    ],
    notes: [
      "Se guarda una apertura y un cierre por tienda, día y tipo de inventario. Para repetirlo, un Administrador, Principal o Super elimina el guardado desde «Reportes guardados».",
      "El reporte guardado es una copia: las ventas o movimientos posteriores no lo cambian.",
      "Si una tienda no guarda el cierre, el sistema lo guarda solo después de las 12 de la noche, sin unidades contadas y con la nota «Cierre guardado automáticamente», para los inventarios de venta y los almacenes.",
      "Las existencias de un día pasado se calculan con los movimientos de inventario, así que el reporte de ayer muestra las cifras de ayer. Los borradores ya descontaron sus productos.",
      "El efectivo es sin el cambio devuelto. Una venta pagada con dos métodos cuenta en los dos, por eso los números de ventas no suman el total.",
      "El importe de cada producto es lo cobrado en las ventas de la moneda elegida; el precio es el de ahora.",
    ],
    related: ["tarjetas-transferencia", "consultar-ventas"],
  },
];
