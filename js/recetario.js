/**
 * Recetario base: 10 desayunos y 20 platos principales de comida casera colombiana.
 *
 * Todas las recetas están calculadas para 4 porciones (3 adultos y una niña). La app
 * escala los ingredientes solo: si el mismo plato va al almuerzo y a la cena, la lista
 * de mercado cuenta 8 porciones.
 *
 * Formato de cada ingrediente:  'Nombre|cantidad|unidad|categoría|nota'
 * Categorías: Carnes, Verduras, Lacteos, Granos, Condimentos, Panaderia, Congelados, Bebidas, Otros.
 * El agua y la sal de la cocción no se listan como compra; van en los pasos.
 */
window.RECETARIO = (function () {
  'use strict';

  const ing = (s) => {
    const p = String(s).split('|');
    return { nombre: p[0], cantidad: Number(p[1]) || 0, unidad: p[2] || 'unidad', categoria: p[3] || 'Otros', nota: p[4] || '' };
  };
  const R = (meta, pasos, ings) => ({
    receta: Object.assign({ porciones: 4, dificultad: 'Fácil', tipo: 'Principal', activa: true }, meta, { pasos: pasos.join('\n') }),
    ingredientes: ings.map(ing),
  });

  // Hogao: la base de casi todo. Se repite en los pasos porque es lo que da el sabor.
  return [

    // ========================= DESAYUNOS =========================

    R({ nombre: 'Arepa con quesito y chocolate', tipo: 'Desayuno', proteina: 'Vegetariano', icono: '🫓', tiempoMin: 25, tags: 'clásico,paisa' },
      [
        'Mezcla la masarepa con 1 cucharadita de sal y 300 ml de agua tibia. Amasa 2 minutos: la masa está lista cuando al apretarla con el puño no se agrieta en los bordes. Si se parte, agrega agua de a cucharadas.',
        'Tapa y deja reposar 5 minutos. La masa termina de beber el agua y queda suave; este descanso es la diferencia entre una arepa tierna y una dura.',
        'Divide en 4 bolas iguales y aplástalas entre dos bolsas plásticas con un plato, de 1 cm de grosor. Repasa los bordes con el dedo mojado para que no se rajen.',
        'Calienta un budare o sartén a fuego medio-alto, sin aceite. Pon las arepas y no las toques 4 minutos: se forma la costra. Voltea y asa 4 minutos más.',
        'Están listas cuando tienen manchas doradas, se inflan un poco y suenan huecas al golpearlas con la uña.',
        'Mientras se asan, calienta la leche con las pastillas de chocolate a fuego medio, moviendo. Cuando suelte el primer humo, batela con molinillo (o licúala 10 segundos) para que haga espuma.',
        'Abre la arepa caliente por un lado, úntale mantequilla y mete una tajada gruesa de quesito: el calor lo derrite solo.',
        'Sirve el chocolate bien caliente y deja un trozo de quesito aparte para quien le guste echarlo al pocillo.',
      ],
      ['Harina de maíz precocida (masarepa)|250|g|Granos', 'Quesito|250|g|Lacteos', 'Chocolate en pastilla|4|unidad|Bebidas', 'Leche|1|L|Lacteos', 'Mantequilla|40|g|Lacteos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Arroz con huevo y maduro', tipo: 'Desayuno', proteina: 'Huevo', icono: '🍳', tiempoMin: 20, tags: 'rápido,sobras' },
      [
        'Pela los maduros y córtalos en tajadas diagonales de 1,5 cm: entre más maduro (cáscara casi negra), más dulce y menos aceite pide.',
        'Calienta 3 cucharadas de aceite en un sartén y fríe las tajadas a fuego medio, 2 a 3 minutos por lado, hasta que se vean doradas y los bordes acaramelados. Escúrrelas en papel.',
        'En el mismo sartén, con una cucharada de aceite, echa el arroz del día anterior y suéltalo con la cuchara para que se caliente parejo, 3 minutos.',
        'Haz un hueco en el centro del arroz, baja el fuego y rompe ahí los huevos. Déjalos 1 minuto sin mover para que la clara cuaje.',
        'Revuelve desde el centro hacia afuera para que el huevo envuelva el arroz en hilos, no en una tortilla. Sal y pimienta.',
        'Apaga en cuanto el huevo deje de verse líquido: con el calor del sartén termina de cuajar y queda cremoso.',
        'Sirve con las tajadas de maduro al lado y, si hay, una tajada de quesito encima del arroz.',
      ],
      ['Arroz cocido|500|g|Sobras|del almuerzo del día anterior', 'Huevos|6|unidad|Lacteos', 'Plátano maduro|2|unidad|Verduras', 'Aceite|4|cda|Condimentos', 'Quesito|100|g|Lacteos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Calentado paisa', tipo: 'Desayuno', proteina: 'Granos', icono: '🍛', tiempoMin: 25, tags: 'paisa,sobras,contundente' },
      [
        'El calentado se hace con las sobras del día anterior: frijoles, arroz y la carne que quedó. No se arma de cero, se revive.',
        'Calienta 2 cucharadas de aceite en un sartén grande y sofríe la cebolla larga y el tomate picados finos hasta que formen una salsita, 5 minutos.',
        'Echa los frijoles con su caldo y deja que hiervan 3 minutos para que suelten sabor.',
        'Agrega el arroz y mézclalo con los frijoles hasta que todo tome un color parejo. Si está muy seco, una cucharada de caldo; si está muy aguado, sube el fuego y deja secar.',
        'Pica la carne que quedó en trocitos y mézclala. Prueba de sal: las sobras ya vienen sazonadas, casi nunca hace falta.',
        'Aparte, fríe los huevos con el borde crocante y asa las arepas.',
        'Sirve el calentado con el huevo encima, la arepa al lado y café. Si hay chicharrón de ayer, pícalo y espárcelo por encima.',
      ],
      ['Frijoles cocidos|400|g|Sobras|del almuerzo anterior', 'Arroz cocido|400|g|Sobras|del almuerzo anterior', 'Carne o chicharrón|200|g|Sobras|lo que quedó', 'Huevos|4|unidad|Lacteos', 'Arepas|4|unidad|Panaderia', 'Cebolla larga|2|rama|Verduras', 'Tomate|1|unidad|Verduras', 'Aceite|2|cda|Condimentos']),

    R({ nombre: 'Huevos pericos con arepa', tipo: 'Desayuno', proteina: 'Huevo', icono: '🍅', tiempoMin: 15, tags: 'rápido,clásico' },
      [
        'Pica muy fino 1 tomate sin semillas y 2 ramas de cebolla larga: entre más fino, más se integra al huevo.',
        'Calienta el aceite a fuego medio y sofríe primero la cebolla larga 2 minutos, hasta que se ponga brillante.',
        'Agrega el tomate y una pizca de sal. Cocina 4 minutos hasta que suelte el agua y quede una salsa espesa, no un charco: ese es el punto del perico.',
        'Bate los huevos con un tenedor solo hasta unir la yema y la clara, sin batirlos de más.',
        'Baja el fuego, echa los huevos y espera 20 segundos antes de mover. Luego revuelve lento con la cuchara, desde el borde hacia el centro.',
        'Apaga cuando todavía se vean un poco brillantes: en el plato terminan de cuajar. Sal y pimienta al final.',
        'Sirve sobre la arepa asada o al lado, con pan y chocolate o café.',
      ],
      ['Huevos|7|unidad|Lacteos', 'Tomate|2|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Arepas|4|unidad|Panaderia', 'Aceite|2|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Changua con cilantro', tipo: 'Desayuno', proteina: 'Huevo', icono: '🥣', tiempoMin: 20, tags: 'caldo,suave' },
      [
        'Pon a hervir 500 ml de agua con la cebolla larga picada y una pizca de sal. Deja 5 minutos para que el agua tome sabor.',
        'Agrega la leche y baja el fuego a medio: la changua no debe hervir fuerte o la leche se corta.',
        'Cuando empiece a temblar en la superficie, rompe los huevos uno por uno y déjalos caer enteros. No los muevas.',
        'Cocina 3 minutos para huevo con la yema blanda, 5 para yema firme. La clara debe verse totalmente blanca.',
        'Apaga y echa el cilantro picado de golpe: el aroma se queda si se agrega fuera del fuego.',
        'Sirve en pocillo hondo con un huevo por persona y pon pan tostado o calado en el fondo para que se empape.',
        'Rectifica la sal en la mesa; la changua se toma bien caliente.',
      ],
      ['Huevos|4|unidad|Lacteos', 'Leche|1|L|Lacteos', 'Cebolla larga|3|rama|Verduras', 'Cilantro|4|rama|Verduras', 'Pan|4|unidad|Panaderia', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Caldo de costilla', tipo: 'Desayuno', proteina: 'Res', icono: '🍲', tiempoMin: 50, tags: 'caldo,levanta muertos' },
      [
        'Lava las costillas y ponlas en una olla con 2 litros de agua fría, la cebolla larga entera y sal. Empezar en frío saca más sabor al hueso.',
        'Lleva a hervir y retira con una cuchara la espuma gris que sube los primeros minutos: eso es lo que deja el caldo turbio.',
        'Baja el fuego y deja hervir suave 25 minutos, tapado a medias.',
        'Agrega las papas peladas y partidas en dos. Cocina 15 minutos más, hasta que al pincharlas entre el cuchillo sin esfuerzo.',
        'Prueba la sal con el caldo ya reducido, no al principio.',
        'Apaga y echa el cilantro picado encima.',
        'Sirve una costilla y una papa por pocillo, con bastante caldo, y la arepa aparte para ir mojando.',
      ],
      ['Costilla de res|1|kg|Carnes|en trozos para caldo', 'Papa|6|unidad|Verduras', 'Cebolla larga|3|rama|Verduras', 'Cilantro|5|rama|Verduras', 'Arepas|4|unidad|Panaderia', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Arepa de chócolo con quesito', tipo: 'Desayuno', proteina: 'Vegetariano', icono: '🌽', tiempoMin: 35, tags: 'dulce,paisa' },
      [
        'Desgrana las mazorcas con un cuchillo, apoyándolas en una tabla y cortando hacia abajo.',
        'Licúa o procesa los granos con la mantequilla derretida, el azúcar y una pizca de sal hasta tener una masa gruesa, no un jugo: debe caer de la cuchara en bloque.',
        'Si quedó muy aguada, agrega 2 cucharadas de masarepa y deja reposar 5 minutos.',
        'Calienta un sartén antiadherente a fuego medio-bajo con un toque de mantequilla.',
        'Pon un cucharón de masa y extiéndela en un círculo de 1 cm. Tapa y cocina 5 minutos: el vapor la cuaja por dentro.',
        'Voltea con cuidado con una espátula ancha y cocina 4 minutos más, hasta que se vea dorada con pintas.',
        'Sirve caliente con una tajada gruesa de quesito encima para que se derrita, y un vaso de chocolate o café.',
      ],
      ['Mazorca|4|unidad|Verduras', 'Quesito|300|g|Lacteos', 'Mantequilla|50|g|Lacteos', 'Azúcar|40|g|Granos', 'Harina de maíz precocida (masarepa)|30|g|Granos|solo si la masa queda aguada', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Avena caliente con banano y canela', tipo: 'Desayuno', proteina: 'Vegetariano', icono: '🥛', tiempoMin: 15, tags: 'rápido,económico' },
      [
        'Pon la leche en una olla con la astilla de canela a fuego medio. Déjala calentar sin que hierva, 3 minutos, para que tome el aroma.',
        'Agrega la avena en hojuelas en lluvia, moviendo con batidor para que no se formen pelotas.',
        'Cocina 6 a 8 minutos moviendo cada tanto, hasta que espese y se vea cremosa. Si queda muy espesa, agrega un chorro de leche.',
        'Endulza con panela raspada o azúcar y una pizca de sal (la sal hace que se sienta más dulce).',
        'Retira la canela y sirve en pocillos hondos.',
        'Corta el banano en rueditas encima y espolvorea canela en polvo.',
        'Acompaña con pan o una arepa pequeña; si quieres más proteína, un huevo cocido por persona.',
      ],
      ['Avena en hojuelas|200|g|Granos', 'Leche|1.2|L|Lacteos', 'Banano|4|unidad|Verduras', 'Panela|100|g|Granos', 'Canela en astilla|2|unidad|Condimentos', 'Canela en polvo|0|al gusto|Condimentos', 'Pan|4|unidad|Panaderia']),

    R({ nombre: 'Patacón con huevo y queso', tipo: 'Desayuno', proteina: 'Huevo', icono: '🍌', tiempoMin: 25, tags: 'costeño,crocante' },
      [
        'Pela los plátanos verdes (con el cuchillo, haciendo un corte a lo largo de la cáscara) y córtalos en trozos de 4 cm.',
        'Fríelos en aceite a fuego medio 5 minutos, hasta que estén dorados pero blandos por dentro. Sácalos.',
        'Aplástalos uno por uno entre dos bolsas con el fondo de un vaso, hasta dejarlos de medio centímetro.',
        'Sube el fuego y devuélvelos al aceite 2 minutos por lado, hasta que queden crocantes y dorados. Escurre en papel y sal en caliente.',
        'En otro sartén fríe los huevos con poca grasa, rompiendo la yema si prefieres, y sazona.',
        'Arma: patacón, huevo encima, queso rallado y una pizca de sal.',
        'Sirve inmediatamente: el patacón pierde la gracia cuando se enfría.',
      ],
      ['Plátano verde|3|unidad|Verduras', 'Huevos|5|unidad|Lacteos', 'Queso campesino|250|g|Lacteos', 'Aceite|250|ml|Condimentos|para freír, se reutiliza', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Fruta con yogur y granola', tipo: 'Desayuno', proteina: 'Vegetariano', icono: '🍓', tiempoMin: 10, tags: 'rápido,liviano,sin cocinar' },
      [
        'Lava bien la fruta. Pica la papaya y el banano en cubos del mismo tamaño para que se vea parejo.',
        'Pon las fresas en rodajas y reserva unas pocas para decorar encima.',
        'En vasos o pocillos hondos, haz capas: primero fruta, luego yogur, luego granola.',
        'Repite las capas y termina con granola para que se mantenga crocante.',
        'Agrega un hilo de miel por encima solo al momento de servir.',
        'Si va para el colegio o el trabajo, lleva la granola aparte en una bolsita y échala al final.',
        'Acompaña con pan tostado o una arepa si alguien queda con hambre.',
      ],
      ['Yogur natural|1|L|Lacteos', 'Granola|300|g|Granos', 'Papaya|1|unidad|Verduras', 'Banano|4|unidad|Verduras', 'Fresas|250|g|Verduras', 'Miel|4|cda|Condimentos']),

    // ========================= PRINCIPALES =========================

    R({ nombre: 'Lentejas guisadas con arroz y maduro', proteina: 'Granos', icono: '🍛', tiempoMin: 55, tags: 'económico,rinde' },
      [
        'Revisa las lentejas con la mano buscando piedritas y enjuágalas. Si tienes una hora, déjalas en agua: quedan más suaves y caen mejor al estómago.',
        'Hogao: en una olla con el aceite sofríe a fuego medio la cebolla y la cebolla larga picadas finas, 5 minutos, hasta que se vean traslúcidas. Agrega el ajo machacado solo 30 segundos, hasta que huela (si se quema amarga todo).',
        'Echa el tomate pelado y picado con una pizca de sal. Deja 10 minutos aplastando con la cuchara hasta que se deshaga en una salsa espesa y de color intenso. Este hogao es el 80% del sabor del plato.',
        'Agrega el tocino en trozos y dóralo con el hogao 3 minutos para que suelte su grasa.',
        'Echa las lentejas escurridas, el comino, el color y 1,5 litros de agua caliente. Hierve y baja a fuego medio-bajo.',
        'A los 20 minutos agrega la zanahoria y la papa en cubos. Cocina 15 a 20 minutos más, hasta que la lenteja esté blanda y el caldo espese. Si se seca, agrega agua caliente, nunca fría.',
        'Sal al final: si entra temprano, la lenteja se endurece. Apaga y echa el cilantro picado.',
        'Mientras hierve, haz el arroz y fríe el maduro en tajadas hasta que esté dorado por los dos lados.',
        'Sirve el arroz al lado, las lentejas encima o en pocillo aparte, y el maduro bordeando el plato.',
      ],
      ['Lentejas|300|g|Granos', 'Arroz|250|g|Granos', 'Plátano maduro|2|unidad|Verduras', 'Tocino o costilla de cerdo|200|g|Carnes', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|3|unidad|Verduras', 'Ajo|3|diente|Verduras', 'Zanahoria|1|unidad|Verduras', 'Papa|2|unidad|Verduras', 'Cilantro|3|rama|Verduras', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Frijoles antioqueños con arroz y aguacate', proteina: 'Granos', icono: '🫘', tiempoMin: 120, tags: 'paisa,rinde,fin de semana' },
      [
        'La noche anterior deja los frijoles en agua que los cubra tres dedos. Al otro día bota esa agua: así no repiten y se cocinan en la mitad del tiempo.',
        'Pon los frijoles en olla a presión con 2 litros de agua, la zanahoria entera, el plátano verde partido en trozos grandes y la garra o pezuña si la vas a usar.',
        'Tapa y cocina 35 minutos a presión desde que empieza a pitar (en olla normal, 2 horas largas, agregando agua caliente cuando baje).',
        'Mientras tanto, haz el hogao: sofríe en aceite la cebolla y la cebolla larga picadas 5 minutos, agrega el ajo 30 segundos y luego el tomate pelado y picado. Cocina 12 minutos hasta que sea una salsa oscura y espesa.',
        'Abre la olla cuando baje la presión. Saca el plátano y la zanahoria, licúalos con un cucharón del caldo y devuélvelos: así espesa natural, sin harina.',
        'Echa el hogao, el comino y sal. Deja hervir destapado 15 minutos para que agarre cuerpo; el frijol debe quedar caldoso pero cremoso, no aguado.',
        'Prueba un frijol: tiene que deshacerse en la lengua. Si todavía resiste, más fuego y más tiempo, nunca más sal todavía.',
        'Haz el arroz blanco y fríe las tajadas de maduro. Corta el aguacate justo antes de servir.',
        'Sirve el frijol en pocillo hondo, el arroz al lado, el maduro, el aguacate en tajadas con sal y la arepa. Si hay chicharrón, encima.',
      ],
      ['Frijol cargamanto|500|g|Granos', 'Arroz|250|g|Granos', 'Plátano verde|1|unidad|Verduras', 'Plátano maduro|2|unidad|Verduras', 'Zanahoria|1|unidad|Verduras', 'Garra de cerdo|300|g|Carnes|opcional, da sabor', 'Aguacate|2|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|4|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Arepas|4|unidad|Panaderia', 'Aceite|4|cda|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Chicharrón crocante con arepa y arroz', proteina: 'Cerdo', icono: '🥓', tiempoMin: 70, dificultad: 'Media', tags: 'paisa,crocante' },
      [
        'Pide el chicharrón en tiras de 3 cm de ancho con cuero y su grasa. Haz cortes en el cuero cada 2 cm sin llegar a la carne: así se abre como abanico y queda crocante.',
        'Frótalo con sal gruesa y déjalo 20 minutos. Después sécalo muy bien con papel: el agua es la enemiga del chicharrón.',
        'Ponlo en una olla ancha con medio vaso de agua y el fuego en medio. El agua lo cocina por dentro mientras suelta su propia grasa.',
        'Cuando el agua se evapore (15 a 20 minutos), el chicharrón empieza a freírse en su grasa. No lo muevas mucho.',
        'Sube un poco el fuego los últimos 10 minutos y voltéalos hasta que el cuero se infle, se dore y suene al golpearlo con la pinza.',
        'Sácalos a una rejilla o papel, nunca a un plato cerrado: el vapor los vuelve a ablandar.',
        'Haz el arroz blanco y asa las arepas. Pica tomate y cebolla con limón y sal para un pico de gallo que corte la grasa.',
        'Sirve el chicharrón sobre la arepa, el arroz al lado, aguacate en tajadas y el pico de gallo encima.',
      ],
      ['Chicharrón de cerdo|1|kg|Carnes|en tiras con cuero', 'Arroz|250|g|Granos', 'Arepas|4|unidad|Panaderia', 'Aguacate|1|unidad|Verduras', 'Tomate|2|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Limón|2|unidad|Verduras', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Sopa de pollo con papa y arroz', proteina: 'Pollo', icono: '🍲', tiempoMin: 50, tags: 'sopa,reconfortante' },
      [
        'Pon las presas de pollo en una olla con 2,5 litros de agua fría, la cebolla larga entera, 2 dientes de ajo y sal. En frío el pollo suelta más sabor al caldo.',
        'Cuando empiece a hervir, retira la espuma de la superficie con una cuchara: ese es el secreto de un caldo claro.',
        'Deja hervir suave 25 minutos tapado a medias. Saca el pollo, desmenúzalo grueso y devuelve los huesos a la olla 10 minutos más; luego cuélalos.',
        'Agrega la papa en cubos, la zanahoria en rodajas y la mazorca partida. Cocina 12 minutos.',
        'Echa el arroz crudo (un puñado por persona) y cocina 12 minutos más, hasta que esté blando y la sopa tome cuerpo.',
        'Devuelve el pollo desmenuzado, prueba la sal y agrega un toque de comino.',
        'Apaga y echa el cilantro picado. Deja reposar 5 minutos tapado: la sopa termina de armarse fuera del fuego.',
        'Sirve con limón para quien quiera, aguacate al lado y arepa o pan.',
      ],
      ['Pollo en presas|1|kg|Carnes', 'Papa|5|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Mazorca|2|unidad|Verduras', 'Arroz|100|g|Granos', 'Cebolla larga|3|rama|Verduras', 'Ajo|3|diente|Verduras', 'Cilantro|5|rama|Verduras', 'Aguacate|1|unidad|Verduras', 'Limón|2|unidad|Verduras', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Sopa de hueso de res con verduras', proteina: 'Res', icono: '🦴', tiempoMin: 90, tags: 'sopa,económico,rinde' },
      [
        'Enjuaga los huesos (de caracol o espinazo, con tuétano). Si quieres un caldo más profundo, dóralos primero 10 minutos en el horno o en la olla seca.',
        'Ponlos en la olla con 3 litros de agua fría, cebolla larga, ajo y sal. Lleva a hervir y quita toda la espuma gris.',
        'Baja el fuego al mínimo y deja 1 hora tapado a medias. Un caldo de hueso se hace con paciencia, no con fuego alto; si borbotea fuerte queda turbio.',
        'Agrega la arracacha y la yuca en trozos grandes y cocina 20 minutos.',
        'Echa la papa, la zanahoria y la mazorca. Cocina 15 minutos más, hasta que todo esté blando pero entero.',
        'Prueba la sal cuando el caldo ya se redujo y agrega una pizca de comino.',
        'Apaga, echa cilantro picado y deja reposar 5 minutos.',
        'Sirve un hueso por plato (el tuétano es lo más apetecido), bastante caldo y verduras, con arroz blanco aparte y limón.',
      ],
      ['Hueso de res|1.5|kg|Carnes|con tuétano', 'Yuca|500|g|Verduras', 'Arracacha|500|g|Verduras', 'Papa|4|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Mazorca|2|unidad|Verduras', 'Arroz|250|g|Granos', 'Cebolla larga|3|rama|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|5|rama|Verduras', 'Limón|2|unidad|Verduras', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Sancocho de gallina', proteina: 'Pollo', icono: '🥘', tiempoMin: 110, dificultad: 'Media', tags: 'sopa,fin de semana,familiar' },
      [
        'La gallina pide tiempo: ponla en la olla con 3 litros de agua fría, cebolla larga, ajo, un poco de color y sal. Hierve y retira la espuma.',
        'Cocina 50 minutos a fuego medio-bajo (o 25 en olla a presión) hasta que la carne empiece a separarse del hueso.',
        'Agrega el plátano verde partido con la mano en trozos (al partirlo así suelta almidón y espesa el caldo) y cocina 15 minutos.',
        'Echa la yuca y la arracacha en trozos grandes. Cocina 15 minutos.',
        'Agrega la papa y la mazorca partida en ruedas. Cocina 15 minutos más, hasta que la yuca se abra sola.',
        'Prueba la sal, agrega comino y deja hervir 5 minutos destapado para concentrar el sabor.',
        'Apaga y echa un puñado grande de cilantro picado.',
        'Sirve en plato hondo con una presa, trozos de cada verdura y mucho caldo. Al lado: arroz blanco, aguacate, limón y ají.',
      ],
      ['Gallina o pollo campesino|1.5|kg|Carnes|en presas', 'Plátano verde|2|unidad|Verduras', 'Yuca|500|g|Verduras', 'Arracacha|400|g|Verduras', 'Papa|5|unidad|Verduras', 'Mazorca|2|unidad|Verduras', 'Arroz|250|g|Granos', 'Aguacate|2|unidad|Verduras', 'Cebolla larga|4|rama|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|1|atado|Verduras', 'Limón|3|unidad|Verduras', 'Color (achiote)|3|g|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Ajiaco de pollo', proteina: 'Pollo', icono: '🥣', tiempoMin: 80, dificultad: 'Media', tags: 'sopa,bogotano' },
      [
        'Cocina las pechugas en 2,5 litros de agua con cebolla larga, ajo y sal, 25 minutos. Sácalas, desmenúzalas y guarda el caldo colado.',
        'El ajiaco se arma con tres papas distintas: la criolla se deshace y espesa, la pastusa da cuerpo y la sabanera queda entera.',
        'Pon en el caldo la papa criolla pelada y entera. Hierve 20 minutos hasta que se desarme sola y el caldo se vuelva amarillo y espeso.',
        'Agrega la papa pastusa en rodajas gruesas y cocina 15 minutos.',
        'Echa la papa sabanera en rodajas y la mazorca en ruedas. Cocina 15 minutos más.',
        'Agrega las guascas estrujadas con la mano (son el sabor que hace que un ajiaco sea ajiaco) y el pollo desmenuzado. Hierve 5 minutos.',
        'Prueba la sal con el caldo ya espeso; debe quedar como una crema suelta.',
        'Sirve y pon en la mesa, aparte: crema de leche, alcaparras y aguacate para que cada uno arme su plato.',
      ],
      ['Pechuga de pollo|800|g|Carnes', 'Papa criolla|500|g|Verduras', 'Papa pastusa|500|g|Verduras', 'Papa sabanera|400|g|Verduras', 'Mazorca|2|unidad|Verduras', 'Guascas|1|sobre|Condimentos', 'Crema de leche|200|ml|Lacteos', 'Alcaparras|100|g|Condimentos', 'Aguacate|2|unidad|Verduras', 'Cebolla larga|3|rama|Verduras', 'Ajo|3|diente|Verduras', 'Cilantro|4|rama|Verduras', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Arroz con pollo', proteina: 'Pollo', icono: '🍚', tiempoMin: 55, tags: 'un solo plato,rinde' },
      [
        'Cocina las pechugas en poca agua con sal, cebolla larga y ajo, 20 minutos. Desmenúzalas y guarda el caldo: con ese caldo se hace el arroz, no con agua.',
        'En una olla ancha calienta el aceite y sofríe la cebolla picada fina 4 minutos, luego el pimentón en cubos pequeños 3 minutos y el ajo 30 segundos.',
        'Agrega el tomate picado y el color. Cocina 8 minutos hasta tener una base espesa.',
        'Echa el arroz crudo y sofríelo 2 minutos en esa base hasta que los granos se vean brillantes: así quedan sueltos y no pegajosos.',
        'Agrega el caldo caliente (dos medidas de caldo por una de arroz), la zanahoria rallada, las arvejas y sal. Prueba el caldo: debe estar un poco más salado de lo normal porque el arroz se lo bebe.',
        'Cuando hierva, baja el fuego al mínimo, tapa y no destapes en 18 minutos.',
        'Destapa, agrega el pollo desmenuzado y el maíz, revuelve con tenedor de abajo hacia arriba y tapa 5 minutos con el fuego apagado.',
        'Sirve con tajadas de maduro, ensalada fresca y ají al lado.',
      ],
      ['Pechuga de pollo|800|g|Carnes', 'Arroz|400|g|Granos', 'Pimentón|1|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Tomate|2|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Arvejas|200|g|Congelados', 'Maíz tierno|200|g|Granos', 'Ajo|3|diente|Verduras', 'Cebolla larga|2|rama|Verduras', 'Plátano maduro|2|unidad|Verduras', 'Aceite|4|cda|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Pollo sudado con papa y arroz', proteina: 'Pollo', icono: '🍗', tiempoMin: 55, tags: 'casero,económico' },
      [
        'Sazona las presas con sal, pimienta, comino y ajo machacado. Déjalas 15 minutos: el aliño tiene que entrar antes del fuego.',
        'Calienta el aceite en una olla ancha y dora las presas 4 minutos por lado, sin moverlas, hasta que tomen color. Ese dorado es sabor, no lo saltes.',
        'Sácalas y en la misma grasa sofríe la cebolla y la cebolla larga 5 minutos, luego el tomate picado y el pimentón. Cocina 10 minutos hasta formar una salsa espesa.',
        'Devuelve el pollo a la olla, báñalo con la salsa y agrega media taza de agua o caldo. Tapa.',
        'Sude a fuego bajo 20 minutos: el vapor cocina y la carne queda jugosa. Voltea las presas a la mitad.',
        'Agrega la papa partida en dos y la zanahoria en rodajas. Tapa y cocina 20 minutos más, hasta que la papa esté blanda y la salsa espesa.',
        'Prueba la sal y apaga. Echa cilantro picado.',
        'Sirve con arroz blanco y una tajada de aguacate; la salsa va por encima del arroz.',
      ],
      ['Pollo en presas|1.2|kg|Carnes', 'Papa|6|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Arroz|250|g|Granos', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|4|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|4|rama|Verduras', 'Aguacate|1|unidad|Verduras', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Pollo al horno con papas y zanahoria', proteina: 'Pollo', icono: '🔥', tiempoMin: 75, tags: 'horno,poco trabajo' },
      [
        'Mezcla en un pocillo el ajo machacado, aceite, jugo de limón, mostaza, sal, pimienta, orégano y un poco de miel.',
        'Unta el pollo por todos lados con esa marinada, también por debajo de la piel. Déjalo reposar 30 minutos (o toda la noche en la nevera: queda mucho mejor).',
        'Precalienta el horno a 200 °C. Mientras, corta las papas en gajos y las zanahorias en bastones.',
        'Pon las verduras en la bandeja con aceite, sal y pimienta, y acomoda el pollo encima: así los jugos del pollo caen sobre las papas.',
        'Hornea 25 minutos a 200 °C, baja a 180 °C y sigue 30 minutos más, bañando el pollo con sus jugos cada 15 minutos.',
        'Para dorar bien la piel, sube a 220 °C los últimos 8 minutos y vigila.',
        'El pollo está listo cuando al pinchar el muslo sale jugo transparente, no rosado. Déjalo reposar 10 minutos antes de partir: así no se escapan los jugos.',
        'Sirve con las papas de la bandeja, ensalada de repollo y tomate, y arroz si alguien lo pide.',
      ],
      ['Pollo en presas|1.5|kg|Carnes|muslos y contramuslos', 'Papa|8|unidad|Verduras', 'Zanahoria|3|unidad|Verduras', 'Ajo|5|diente|Verduras', 'Limón|2|unidad|Verduras', 'Mostaza|2|cda|Condimentos', 'Miel|1|cda|Condimentos', 'Orégano|2|g|Condimentos', 'Repollo|0.5|unidad|Verduras', 'Tomate|2|unidad|Verduras', 'Aceite|5|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Costillas de cerdo en salsa BBQ con aguacate', proteina: 'Cerdo', icono: '🍖', tiempoMin: 100, dificultad: 'Media', tags: 'horno,consentidor' },
      [
        'Quita la telita blanca del lado del hueso de las costillas (se agarra con papel y se jala): sin ella la carne queda más tierna.',
        'Frota las costillas con una mezcla de sal, pimienta, comino, paprika, ajo en polvo y una cucharada de panela raspada. Déjalas 30 minutos.',
        'Envuélvelas bien en papel aluminio y hornéalas 70 minutos a 160 °C. Ese vapor encerrado es lo que las deja deshaciéndose.',
        'Mientras, haz la salsa: sofríe cebolla rallada en un poco de aceite, agrega salsa de tomate, panela, vinagre, mostaza, salsa negra y una pizca de comino. Cocina 10 minutos a fuego bajo hasta que brille y espese.',
        'Abre el aluminio, bota el líquido que suelta y pinta las costillas con la salsa generosamente.',
        'Sube el horno a 220 °C y hornéalas destapadas 12 a 15 minutos, pintándolas otra vez a la mitad, hasta que la salsa se vea pegajosa y con bordes tostados.',
        'Déjalas reposar 5 minutos y pártelas entre los huesos.',
        'Sirve con aguacate en tajadas con sal y limón, arroz blanco o papa asada, y el resto de la salsa aparte.',
      ],
      ['Costilla de cerdo|1.5|kg|Carnes|en tira', 'Aguacate|2|unidad|Verduras', 'Arroz|250|g|Granos', 'Salsa de tomate|300|ml|Condimentos', 'Panela|100|g|Granos', 'Vinagre|3|cda|Condimentos', 'Mostaza|2|cda|Condimentos', 'Salsa negra|2|cda|Condimentos', 'Cebolla|1|unidad|Verduras', 'Limón|2|unidad|Verduras', 'Paprika|3|g|Condimentos', 'Ajo en polvo|3|g|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Cerdo asado al horno con yuca y ají', proteina: 'Cerdo', icono: '🐖', tiempoMin: 95, dificultad: 'Media', tags: 'horno,familiar' },
      [
        'Haz cortes profundos en la carne con un cuchillo pequeño y mete ahí ajo machacado con sal: el aliño tiene que llegar al centro, no quedarse en la superficie.',
        'Adoba con sal, pimienta, comino, orégano, jugo de naranja y un chorro de cerveza o vinagre. Deja en la nevera mínimo 2 horas, ideal de un día para otro.',
        'Saca la carne de la nevera 30 minutos antes de hornear para que no entre helada.',
        'Precalienta a 180 °C. Pon la carne en una bandeja con su adobo, la cebolla en gajos y media taza de agua. Tapa con aluminio.',
        'Hornea 60 minutos tapado. Destapa, báñala con el jugo de la bandeja y hornea 25 minutos más a 200 °C para que se dore.',
        'Mientras, cocina la yuca en agua con sal 25 minutos hasta que se abra; escúrrela de una vez para que no se aguade.',
        'Ají casero: pica muy fino cebolla larga, cilantro, tomate y ají picante; mezcla con jugo de limón, un poco de agua, vinagre y sal. Déjalo reposar 15 minutos.',
        'Deja reposar la carne 10 minutos y córtala en contra de la fibra, en tajadas delgadas. Sirve con la yuca, el ají y arroz o ensalada.',
      ],
      ['Lomo o pernil de cerdo|1.5|kg|Carnes', 'Yuca|1|kg|Verduras', 'Arroz|250|g|Granos', 'Naranja|3|unidad|Verduras', 'Cebolla|2|unidad|Verduras', 'Ajo|6|diente|Verduras', 'Cebolla larga|3|rama|Verduras', 'Cilantro|5|rama|Verduras', 'Tomate|2|unidad|Verduras', 'Ají picante|2|unidad|Verduras', 'Limón|3|unidad|Verduras', 'Vinagre|3|cda|Condimentos', 'Orégano|2|g|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Carne asada con papa y ensalada', proteina: 'Res', icono: '🥩', tiempoMin: 40, tags: 'rápido,parrilla' },
      [
        'Saca la carne de la nevera 20 minutos antes: la carne fría se cocina por fuera y queda cruda por dentro.',
        'Sécala con papel y sazónala con sal gruesa y pimienta justo antes de ponerla al fuego. Si la salas mucho antes, suelta agua y no dora.',
        'Calienta el sartén o la parrilla a fuego alto hasta que humee. Pon un hilo de aceite, no más.',
        'Pon los filetes sin encimarlos y no los toques 3 minutos: lo que se forma en esa cara es la costra dorada que da el sabor.',
        'Voltea una sola vez y cocina 2 a 3 minutos más para término medio (4 si la quieren bien asada). Al final echa una cucharada de mantequilla con ajo y báñalos con ella.',
        'Pasa la carne a una tabla y déjala reposar 5 minutos tapada con aluminio: los jugos se reparten y no se quedan en el plato.',
        'Cocina las papas criollas en agua con sal 20 minutos y luego dóralas en el mismo sartén con la grasa que quedó.',
        'Ensalada: repollo rallado fino, tomate, cebolla en plumas y zanahoria rallada, con limón, aceite, sal y pimienta. Sirve todo junto con arroz.',
      ],
      ['Carne de res para asar|800|g|Carnes|punta de anca o churrasco', 'Papa criolla|800|g|Verduras', 'Arroz|250|g|Granos', 'Repollo|0.5|unidad|Verduras', 'Tomate|3|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Limón|2|unidad|Verduras', 'Ajo|3|diente|Verduras', 'Mantequilla|40|g|Lacteos', 'Aceite|3|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Sudado de res con papa criolla', proteina: 'Res', icono: '🍲', tiempoMin: 85, tags: 'casero,rinde' },
      [
        'Corta la carne en cubos de 4 cm y sazónala con sal, pimienta, comino y ajo. Déjala 15 minutos.',
        'Dórala por tandas en una olla con aceite bien caliente. Si echas toda de una vez suelta agua y se cuece en vez de dorarse.',
        'Saca la carne y en la misma olla sofríe cebolla, cebolla larga y pimentón 6 minutos; agrega tomate picado y color, y cocina 10 minutos hasta formar una salsa espesa.',
        'Devuelve la carne con sus jugos, agrega 2 tazas de agua caliente y la hoja de laurel. Tapa.',
        'Cocina a fuego bajo 45 minutos (o 20 en olla a presión) hasta que la carne se deje partir con la cuchara.',
        'Agrega la papa criolla entera y la papa común en trozos. Cocina 20 minutos destapado: la criolla se deshace y espesa la salsa sola.',
        'Prueba la sal, retira el laurel y echa cilantro picado.',
        'Sirve con arroz blanco, la salsa por encima y tajadas de maduro al lado.',
      ],
      ['Carne de res para sudar|1|kg|Carnes|posta o muchacho', 'Papa criolla|500|g|Verduras', 'Papa|4|unidad|Verduras', 'Arroz|250|g|Granos', 'Plátano maduro|2|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|4|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|4|rama|Verduras', 'Laurel|2|hoja|Condimentos', 'Aceite|3|cda|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Carne molida guisada con arroz y tajadas', proteina: 'Res', icono: '🍝', tiempoMin: 35, tags: 'rápido,económico,les gusta a los niños' },
      [
        'Calienta el aceite y sofríe la cebolla picada fina 4 minutos; agrega el pimentón 3 minutos y el ajo 30 segundos.',
        'Sube el fuego y echa la carne molida. Déjala quieta 2 minutos para que dore por debajo y después desármala con la cuchara: así sabe a carne y no a carne hervida.',
        'Cuando no quede nada rosado, agrega el tomate picado, el comino, el color, sal y pimienta.',
        'Cocina 10 minutos a fuego medio hasta que el tomate se deshaga y el guiso se vea jugoso pero no aguado.',
        'Agrega la zanahoria rallada y las arvejas y cocina 5 minutos más (así entran verduras sin que nadie proteste).',
        'Si quieres más salsa, media taza de caldo o agua y 3 minutos de fuego.',
        'Prueba la sal, apaga y echa cilantro picado.',
        'Sirve con arroz blanco, tajadas de maduro fritas y aguacate. Guarda un poco: es el relleno perfecto para arepas al otro día.',
      ],
      ['Carne molida de res|800|g|Carnes', 'Arroz|250|g|Granos', 'Plátano maduro|2|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Tomate|4|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Arvejas|200|g|Congelados', 'Ajo|3|diente|Verduras', 'Cilantro|3|rama|Verduras', 'Aguacate|1|unidad|Verduras', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Albóndigas en salsa de tomate con arroz', proteina: 'Res', icono: '🧆', tiempoMin: 50, tags: 'familiar,les gusta a los niños' },
      [
        'Remoja la miga de pan en un poco de leche 5 minutos y estrújala. Ese pan mojado es lo que hace la albóndiga jugosa en vez de dura.',
        'Mezcla con la mano la carne molida, el pan, el huevo, la cebolla rallada, el ajo machacado, cilantro picado, sal, pimienta y comino. Mezcla solo hasta unir: si la amasas mucho queda apretada.',
        'Arma bolas del tamaño de una pelota de ping pong con las manos húmedas. Te deben salir unas 20.',
        'Dóralas en un sartén con aceite por tandas, girándolas, 5 minutos. No tienen que cocinarse por dentro todavía, solo tomar color.',
        'En la misma olla sofríe cebolla y pimentón 5 minutos, agrega tomate picado (o salsa de tomate), una pizca de azúcar para quitar la acidez, orégano y laurel. Cocina 10 minutos.',
        'Devuelve las albóndigas a la salsa con media taza de agua, tapa y cocina a fuego bajo 20 minutos, moviendo la olla (no la cuchara) para no romperlas.',
        'Prueba la salsa de sal y retira el laurel.',
        'Sirve con arroz blanco y ensalada; también quedan muy bien con pasta o con puré de papa.',
      ],
      ['Carne molida de res|800|g|Carnes', 'Pan|2|unidad|Panaderia|para la miga', 'Huevos|1|unidad|Lacteos', 'Leche|100|ml|Lacteos', 'Arroz|250|g|Granos', 'Tomate|6|unidad|Verduras', 'Salsa de tomate|200|ml|Condimentos', 'Cebolla|2|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|4|rama|Verduras', 'Laurel|2|hoja|Condimentos', 'Orégano|2|g|Condimentos', 'Azúcar|5|g|Granos', 'Aceite|4|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Espagueti a la boloñesa', proteina: 'Res', icono: '🍝', tiempoMin: 45, tags: 'les gusta a los niños,rápido' },
      [
        'Pica muy fino cebolla, zanahoria y apio y sofríelos en aceite a fuego medio 8 minutos, hasta que estén blandos y dulces. Esa base lenta es lo que diferencia una boloñesa de una salsa con carne.',
        'Agrega el ajo 30 segundos, sube el fuego y echa la carne molida. Déjala dorar sin mover 2 minutos y luego desármala.',
        'Cuando no quede líquido, agrega el tomate picado, la salsa de tomate, laurel, orégano, sal, pimienta y una pizca de azúcar.',
        'Baja el fuego y deja la salsa 20 minutos destapada, moviendo de vez en cuando. Si espesa mucho, un poco de agua o leche (la leche la vuelve más suave).',
        'Mientras, pon abundante agua a hervir con bastante sal (debe sabar a mar). Cuando borbotee fuerte, echa la pasta.',
        'Cocina la pasta 1 minuto menos de lo que dice el paquete y guarda una taza del agua de cocción antes de colarla.',
        'Mezcla la pasta con la salsa en la olla, con un chorro de esa agua, 1 minuto a fuego medio: así la salsa se pega a la pasta y no queda nadando.',
        'Sirve con queso rallado por encima y pan al lado si hay.',
      ],
      ['Pasta espagueti|500|g|Granos', 'Carne molida de res|600|g|Carnes', 'Tomate|5|unidad|Verduras', 'Salsa de tomate|300|ml|Condimentos', 'Cebolla|1|unidad|Verduras', 'Zanahoria|1|unidad|Verduras', 'Apio|2|rama|Verduras', 'Ajo|4|diente|Verduras', 'Queso parmesano o costeño|200|g|Lacteos', 'Laurel|2|hoja|Condimentos', 'Orégano|2|g|Condimentos', 'Azúcar|5|g|Granos', 'Aceite|3|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Mojarra frita con arroz de coco y patacón', proteina: 'Pescado', icono: '🐟', tiempoMin: 60, dificultad: 'Media', tags: 'costeño,especial' },
      [
        'Haz tres cortes diagonales a cada lado de la mojarra, hasta el hueso: así se cocina parejo y el aliño entra.',
        'Adóbala con sal, pimienta, ajo machacado y jugo de limón por dentro y por fuera. Déjala 20 minutos.',
        'Arroz de coco: ralla el coco y licúalo con 2 tazas de agua caliente; cuela y aprieta para sacar la leche. Pon esa leche a hervir con panela hasta que se vea el aceite y queden los titoté (los granitos oscuros).',
        'Agrega el arroz, 2 tazas de agua y sal, revuelve una sola vez, tapa y cocina a fuego bajo 20 minutos sin destapar.',
        'Seca muy bien la mojarra con papel y pásala por harina de trigo sacudiendo el exceso: sin humedad no salpica y queda crocante.',
        'Fríela en aceite abundante y caliente (debe chisporrotear al acercar la cola) 6 a 7 minutos por lado, sin moverla, hasta que esté dorada y la aleta se desprenda sola.',
        'Patacones: fríe los trozos de plátano verde 5 minutos, aplástalos y vuélvelos a freír 2 minutos por lado. Sal en caliente.',
        'Suero o ensalada: repollo rallado con tomate, cebolla, limón y sal. Sirve la mojarra entera con el arroz de coco, patacón y limón.',
      ],
      ['Mojarra|4|unidad|Carnes|enteras, limpias', 'Arroz|350|g|Granos', 'Coco|1|unidad|Verduras', 'Panela|80|g|Granos', 'Plátano verde|3|unidad|Verduras', 'Harina de trigo|150|g|Granos', 'Limón|4|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Repollo|0.5|unidad|Verduras', 'Tomate|2|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Aceite|300|ml|Condimentos|para freír, se reutiliza', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Tilapia sudada en leche de coco', proteina: 'Pescado', icono: '🥥', tiempoMin: 40, tags: 'liviano,costeño' },
      [
        'Sazona los filetes con sal, pimienta, un poco de comino y jugo de limón. Déjalos 10 minutos, no más: el limón empieza a cocinar el pescado.',
        'En un sartén ancho sofríe en aceite la cebolla en plumas y el pimentón en tiras 5 minutos, luego el ajo 30 segundos.',
        'Agrega el tomate picado y cocina 8 minutos hasta formar una salsa.',
        'Echa la leche de coco y deja que hierva suave 5 minutos para que espese un poco. Prueba la sal ahora, antes de meter el pescado.',
        'Acomoda los filetes sobre la salsa sin encimarlos, tapa y baja el fuego.',
        'Cocina 8 a 10 minutos sin voltearlos: el vapor los cocina por encima. Están listos cuando el centro pasa de transparente a blanco opaco y se desmenuza con el tenedor.',
        'Apaga y echa cilantro picado y un chorro de limón.',
        'Sirve con arroz blanco, patacón o yuca cocida, y bañado con su salsa de coco.',
      ],
      ['Filete de tilapia|1|kg|Carnes', 'Leche de coco|400|ml|Granos', 'Arroz|250|g|Granos', 'Yuca|500|g|Verduras', 'Cebolla|1|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Tomate|3|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Cilantro|5|rama|Verduras', 'Limón|3|unidad|Verduras', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Garbanzos guisados con costilla', proteina: 'Granos', icono: '🫘', tiempoMin: 90, tags: 'económico,rinde' },
      [
        'Deja los garbanzos en agua desde la noche anterior con una cucharadita de sal: duplican su tamaño y se cocinan en la mitad del tiempo.',
        'Cocínalos en olla a presión con agua nueva que los cubra, 25 minutos desde que pita (o 1 hora y media en olla normal). Deben quedar blandos pero enteros.',
        'Aparte, sazona la costilla con sal, pimienta y comino y dórala en una olla con aceite, 8 minutos, hasta que tenga color por todos lados.',
        'En esa misma grasa sofríe cebolla y cebolla larga 5 minutos, agrega el ajo y después el tomate con el pimentón. Cocina 10 minutos hasta tener un hogao espeso.',
        'Devuelve la costilla, agrega los garbanzos con una taza de su agua de cocción, el laurel y el color.',
        'Deja hervir destapado 20 minutos para que todo se junte y la salsa espese. Machaca unos cuantos garbanzos contra la olla: así espesa solo.',
        'Agrega la papa en cubos y cocina 15 minutos más. Prueba la sal y retira el laurel.',
        'Sirve con arroz blanco y aguacate; al otro día sabe todavía mejor.',
      ],
      ['Garbanzos|500|g|Granos', 'Costilla de cerdo|800|g|Carnes|en trozos', 'Arroz|250|g|Granos', 'Papa|3|unidad|Verduras', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|4|unidad|Verduras', 'Pimentón|1|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Aguacate|1|unidad|Verduras', 'Cilantro|3|rama|Verduras', 'Laurel|2|hoja|Condimentos', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Color (achiote)|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Sopa de lentejas con verduras', proteina: 'Granos', icono: '🥣', tiempoMin: 50, tags: 'sopa,económico,liviano' },
      [
        'Enjuaga las lentejas. No necesitan remojo para sopa porque aquí se quieren bien blandas.',
        'Sofríe en la olla, con aceite, la cebolla, la cebolla larga y el apio picados finos, 6 minutos; agrega el ajo 30 segundos.',
        'Agrega el tomate picado y cocina 8 minutos hasta formar una base espesa.',
        'Echa las lentejas, 2 litros de agua caliente, el laurel y el comino. Hierve y baja el fuego.',
        'A los 20 minutos agrega zanahoria, papa y ahuyama en cubos. Cocina 20 minutos más.',
        'La ahuyama se deshace y espesa la sopa sola; si la quieres más cremosa, licúa dos cucharones y devuélvelos a la olla.',
        'Prueba la sal al final, retira el laurel y echa cilantro picado.',
        'Sirve bien caliente con arroz blanco aparte, aguacate y un chorro de limón.',
      ],
      ['Lentejas|400|g|Granos', 'Zanahoria|2|unidad|Verduras', 'Papa|3|unidad|Verduras', 'Ahuyama|400|g|Verduras', 'Apio|2|rama|Verduras', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|2|rama|Verduras', 'Tomate|3|unidad|Verduras', 'Ajo|3|diente|Verduras', 'Arroz|250|g|Granos', 'Cilantro|4|rama|Verduras', 'Aguacate|1|unidad|Verduras', 'Limón|2|unidad|Verduras', 'Laurel|2|hoja|Condimentos', 'Aceite|3|cda|Condimentos', 'Comino|3|g|Condimentos', 'Sal|0|al gusto|Condimentos']),

    R({ nombre: 'Pasta con atún y tomate', proteina: 'Pescado', icono: '🥫', tiempoMin: 30, tags: 'rápido,despensa,económico' },
      [
        'Pon el agua a hervir con bastante sal mientras haces la salsa: así todo queda listo al mismo tiempo.',
        'Sofríe en aceite de oliva la cebolla picada fina 5 minutos y el ajo laminado 30 segundos, cuidando que no se dore de más.',
        'Agrega el tomate picado, la salsa de tomate, orégano, sal, pimienta y una pizca de azúcar. Cocina 10 minutos.',
        'Escurre el atún y agrégalo al final, desmenuzado, solo 2 minutos: si lo cocinas mucho se vuelve seco y harinoso.',
        'Echa las aceitunas picadas y las alcaparras si te gustan; dan el toque salado que necesita el atún.',
        'Cocina la pasta 1 minuto menos de lo que dice el paquete y guarda una taza del agua.',
        'Mezcla la pasta con la salsa y un chorro del agua de cocción, a fuego medio 1 minuto.',
        'Sirve con queso rallado, perejil o cilantro picado y limón.',
      ],
      ['Pasta|500|g|Granos', 'Atún en lata|4|unidad|Granos', 'Tomate|5|unidad|Verduras', 'Salsa de tomate|200|ml|Condimentos', 'Cebolla|1|unidad|Verduras', 'Ajo|4|diente|Verduras', 'Aceitunas|100|g|Condimentos', 'Queso parmesano o costeño|150|g|Lacteos', 'Limón|2|unidad|Verduras', 'Orégano|2|g|Condimentos', 'Aceite|4|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),

    R({ nombre: 'Arroz con pollo y verduras al wok', proteina: 'Pollo', icono: '🥡', tiempoMin: 30, tags: 'rápido,sobras,distinto' },
      [
        'Este plato se hace con arroz del día anterior: el arroz frío y seco se suelta, el recién hecho se vuelve engrudo.',
        'Corta la pechuga en tiras delgadas y sazónala con sal, pimienta, ajo y una cucharada de salsa de soya.',
        'Calienta un sartén grande o wok a fuego alto con aceite. Sella el pollo 4 minutos sin moverlo mucho y sácalo.',
        'En el mismo sartén echa la cebolla en plumas, el pimentón en tiras, la zanahoria en bastones y la habichuela. Saltea 4 minutos a fuego alto: deben quedar crocantes, no blandas.',
        'Haz un espacio, echa el huevo batido y revuélvelo rápido hasta que cuaje en hilos.',
        'Agrega el arroz, suéltalo con la cuchara y saltea 3 minutos para que se caliente parejo y tome el sabor del sartén.',
        'Devuelve el pollo, agrega salsa de soya, un toque de salsa negra y cebolla larga picada. Mezcla 1 minuto y prueba la sal (la soya ya trae bastante).',
        'Sirve con limón y, si hay, un huevo frito encima.',
      ],
      ['Arroz cocido|700|g|Sobras|del día anterior', 'Pechuga de pollo|600|g|Carnes', 'Huevos|3|unidad|Lacteos', 'Pimentón|1|unidad|Verduras', 'Zanahoria|2|unidad|Verduras', 'Habichuela|200|g|Verduras', 'Cebolla|1|unidad|Verduras', 'Cebolla larga|3|rama|Verduras', 'Ajo|4|diente|Verduras', 'Salsa de soya|4|cda|Condimentos', 'Salsa negra|1|cda|Condimentos', 'Limón|2|unidad|Verduras', 'Aceite|3|cda|Condimentos', 'Sal|0|al gusto|Condimentos', 'Pimienta|0|al gusto|Condimentos']),
  ];
})();
