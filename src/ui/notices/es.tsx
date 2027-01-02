// El manual en español de España (5.35): los mismos capítulos que el francés, con las palabras españolas de la app.
import type { BadgeId } from "../../badges";
import { ICONES } from "../icones";
import { Geste, ListeBadges, PageMerci, Recit, type Chapitre } from "./outils";

const ROLE_BADGES: { b: BadgeId; role: string }[] = [
  {
    b: "aube",
    role: "Abre la jornada: el tiempo, un recordatorio de la víspera, quién te acompaña. Sin gesta, declara una.",
  },
  {
    b: "crepuscule",
    role: "Cierra la jornada: el campamento, la ración (si las raciones están activadas en los Ajustes), la guardia de noche y «¿Y la gesta?».",
  },
  {
    b: "memoire",
    role: "«¿Dónde estoy?»: la gesta, los compañeros, los últimos hechos, los hilos abiertos.",
  },
  {
    b: "route",
    role: "Partir de viaje (destino, terreno, ritmo), o un alto en el camino. Más allá de 8 horas de camino en un día, la marcha forzada pide una tirada de salvación de Constitución cada hora (se puede desactivar). Terrenos de altitud (alta montaña, escarpado, paso de montaña, glaciar) y casilla «El terreno está nevado»: bajo la nieve, sin ritmo rápido; en alta montaña y en el paso, cada hora de marcha cuenta doble para el agotamiento; los incidentes del alto siguen el terreno (alud, cornisa, mojón, grieta…).",
  },
  {
    b: "lieu",
    role: "Llegar a algún sitio (un lugar siempre tiene nombre), o el tiempo que pasa allí mismo. Bajo unas ruinas, un lugar subterráneo, una fortaleza o un santuario, o bajo cualquier lugar unido a una de tus mazmorras: bajas, en alambre.",
  },
  {
    b: "rencontre",
    role: "Un PNJ: elegido, propuesto o por sorpresa (a veces una cara conocida).",
  },
  {
    b: "combat",
    role: "La crónica de un combate: los adversarios, quién luchó, los PX repartidos.",
  },
  {
    b: "trouvaille",
    role: "Monedas, un objeto, una pista, rara vez un objeto mágico.",
  },
  {
    b: "fil",
    role: "Una intriga en curso: abrirla, hacerla avanzar, resolverla. Cada gesta ve sus propios hilos y los de las gestas unidas a ella (una continuación, un grupo dividido): las intrigas de una campaña se cruzan, las de una gesta de prueba quedan aparte.",
  },
  {
    b: "bestiaire",
    role: "Abre el generador de encuentros del Grimorio, listo para combatir.",
  },
  {
    b: "evenement",
    role: "Lo que ocurre y no encaja en ninguna otra insignia: una tormenta, una caída, un sueño, una decisión. Ideas si te atascas, ★ momento clave, un hilo que avanzar, la última respuesta del Oráculo. También sin insignia: el botón «Anotar un acontecimiento», encima del diario en la pantalla de inicio.",
  },
];

// 6.24 : les mentions servent deux fois, aux crédits et au générique.
const MentionSrd = () => (
  <>
    Este trabajo incluye material del Documento de referencia del sistema
    5.2.1 («SRD 5.2.1») de Wizards of the Coast LLC, disponible en
    https://www.dndbeyond.com/srd. El SRD 5.2.1 se distribuye bajo la
    licencia Creative Commons Atribución 4.0 Internacional, disponible en
    https://creativecommons.org/licenses/by/4.0/legalcode.
  </>
);
const MentionPolice = () => (
  <>
    Tipografía de los títulos: Cinzel, de Natanael Gama (SIL Open Font
    License 1.1).
  </>
);

export const CHAPITRES: Chapitre[] = [
  {
    id: "idee",
    icone: "quete",
    titre: "En dos palabras",
    contenu: (
      <>
        <p>
          Juegas en solitario, en tu cabeza, a un juego de rol compatible 5E
          (reglas 2024). Cada vez que la historia avanza, tocas una insignia
          con el móvil: la app anota una línea en el diario y luego te ayuda en
          ese momento (reglas, ideas, dados).
        </p>
        <p>
          Ella guarda la memoria por ti: dónde estás, con quién, qué ha
          pasado. Tú cuentas la historia.
        </p>
        <p class="contexte">
          Abajo, tres pestañas: <strong>❦ Grimorio</strong> (héroes,
          monstruos, conjuros, combate), <strong>✦ Gesta</strong> (el diario y
          las insignias), <strong>⬢ Dados</strong>.
        </p>
      </>
    ),
  },
  {
    id: "installer",
    icone: "importer",
    titre: "Instalar la app",
    contenu: (
      <ol>
        <li>Abre el sitio en Safari, una vez, con conexión.</li>
        <li>
          Toca <strong>Compartir</strong>, luego{" "}
          <strong>Añadir a pantalla de inicio</strong> (desplaza el menú si no
          lo ves), luego <strong>Añadir</strong>. El icono del sol Q aparece
          en la pantalla de inicio.
        </li>
        <li>
          <strong>Tus datos</strong>: en iPhone, la app instalada guarda sus
          propios datos, separados de los de Safari. Si ya has jugado en
          Safari, usa primero allí «Hacer la copia ahora» (pantalla Copia de
          seguridad) y luego, en la app instalada, «Elegir un archivo de
          copia…».
        </li>
        <li>
          Abre la app desde su icono: abajo en la pantalla de inicio, «Sin
          red» debe decir <em>lista</em>. A partir de entonces, la app
          funciona sin conexión.
        </li>
        <li>
          Las insignias abren la app solas: acerca la parte de arriba del
          móvil a la insignia.
        </li>
        <li>
          <strong>Programar una insignia</strong> (NTAG215, con una app como
          NFC Tools): escribe en ella una dirección web, de la forma
          <br />
          <code>
            https://3ieemmanuelperez.github.io/NFCQuest/?b=aube&amp;v=1
          </code>
          <br />
          sustituyendo <code>aube</code> por el código de la insignia:{" "}
          <code>aube</code> (Alba), <code>route</code> (Camino),{" "}
          <code>lieu</code> (Lugar), <code>rencontre</code> (Encuentro),{" "}
          <code>combat</code> (Combate), <code>trouvaille</code> (Hallazgo),{" "}
          <code>fil</code> (Hilo), <code>crepuscule</code> (Crepúsculo),{" "}
          <code>memoire</code> (Memoria), <code>bestiaire</code> (Bestiario),{" "}
          <code>evenement</code> (Acontecimiento). Sin tildes ni mayúsculas:
          los códigos son los mismos en todos los idiomas.
        </li>
        <li>
          <strong>Jugar sin insignias</strong>: en Gesta, justo antes del
          Diario, «La Inspiración Celeste» se despliega: toca una insignia, es
          como si la acercaras al teléfono.
          Sin gesta en curso, «Gesta sin insignia» declara una.
        </li>
        <li>
          La <strong>portada</strong> (Questaria, Gestas por todas partes, como
          quieras) aparece al abrir la app y vuelve si la app no ha recibido
          ninguna insignia en dos minutos. Abajo, si se marca en los Ajustes (6.63), un scroll al estilo de las
          demos de los años 80 hace desfilar «Hola» y «Paz» en los seis
          idiomas de Questaria, en tres modelos que se suceden al azar (las
          barras de raster, la ola, el espejo), sin fin. Tócala para entrar:
          ya no se desvanece sola.
        </li>
      </ol>
    ),
  },
  {
    id: "journee",
    icone: "route",
    titre: "Una jornada de juego",
    contenu: (
      <>
        <ol>
          <li>
            <strong>Alba</strong>: se abre la jornada. Lee el tiempo, marca a
            quién te acompaña, anota el plan del día si quieres.
          </li>
          <li>
            <strong>Los hechos del día</strong>: Camino, Lugar, Encuentro,
            Combate, Hallazgo, Hilo… según avanza la historia.
          </li>
          <li>
            <strong>⚑ Acción</strong>: junto a «Anotar un acontecimiento», para jugar
            un momento entero en lugar de una sola tirada. Escalar un
            acantilado, vadear un río, registrar una cripta: encadenas pruebas
            (un héroe, una habilidad, una CD si quieres, un bonificador o un
            penalizador), relato, la respuesta del Oráculo, consecuencias (PG
            perdidos o recuperados, el tiempo que pasa). Opcionalmente, un
            desafío: tantos éxitos antes de tantos fallos. La Acción sigue
            abierta de un día para otro y se escribe en el diario en cada paso;
            la cierras como lograda, fallida o terminada.
          </li>
          <li>
            <strong>Crepúsculo</strong>: el campamento, la noche y luego «¿Y la
            gesta?»: seguir mañana, ponerla en pausa o cerrarla.
          </li>
          <li>
            ¿Perdido? <strong>Memoria</strong> te lo resume todo.
          </li>
        </ol>
        <h3>Las once insignias</h3>
        <ListeBadges roles={ROLE_BADGES} />
        <h3>Conviene saber</h3>
        <ul>
          <li>
            La misma insignia tocada dos veces en menos de 10 segundos solo
            cuenta una vez.
          </li>
          <li>
            Una insignia tocada a destiempo (sin gesta, jornada cerrada) no se
            pierde: la app propone empezar la gesta o abrir la jornada y luego
            la vuelve a aplicar.
          </li>
          <li>
            Tocar una línea del diario (pestaña Gesta) permite completarla o
            corregirla.
          </li>
          <li>
            <strong>La ambientación de la gesta</strong>: al crear una gesta, se
            elige «⚔ Fantasía medieval» (por defecto) o «🏙 Urbana». Una gesta
            urbana cambia el paisaje del viaje: ya no hay colinas ni bosques,
            sino una ciudad, más gris y menos alegre, en tres filas de edificios
            (antenas, depósitos, chimeneas, algunos hastiales) y una calle con
            farolas. De día, las ventanas están oscuras; de noche, una de cada
            tres se enciende y las farolas brillan. El tiempo no cambia: llueve,
            nieva (la nieve blanquea los tejados), la niebla ahoga la lejanía.
            Ni fuego de campamento ni pájaros: solo se oye el tiempo. La leyenda
            dice «En la ciudad».
          </li>
          <li>
            <strong>El paisaje del viaje</strong>: en lo alto de la pantalla de
            inicio, una franja pinta el estado del viaje. El terreno del camino
            (bosque, montaña, alta montaña sobre un mar de nubes, acantilados
            escarpados, un paso y su mojón, un glaciar y sus grietas, llanura,
            pantano, nieve, costa…) dibuja el horizonte, bajo la nieve si está
            marcada o si cae, que el clima y la estación repintan (desierto, jungla,
            otoño rojizo, invierno blanco). La nieve se posa en los árboles según el frío: la punta de los
            abetos en invierno, franjas en sus ramas tras una gran nevada, y un
            fino ribete en las ramas desnudas de los árboles muertos; su borde
            nunca es una regla, ondula como las crestas. El lugar donde estás pone en él sus
            edificios (aldea, ciudad, fortaleza, ruinas, santuario, puerto…).
            El cielo sigue el momento del día: el sol y la luna en su arco, las
            estrellas de noche y el tiempo del día. Cuando nieva, las montañas blanquean desde las cumbres: la
            primera mañana, solo las cimas lejanas; luego el límite baja hora a
            hora, y vuelve a empezar más abajo al día siguiente si sigue
            nevando. La nieve abraza las crestas, baja por los corredores, se
            sonroja al alba y al ocaso; su sombra es azul. Cuando deja de nevar,
            se funde despacio en los días siguientes (más despacio con frío
            intenso). Con <strong>ventisca</strong>, el viento empuja los copos casi de lado, a ráfagas, la lejanía desaparece en un blanco que va y viene, y cuaja más nieve. Con <strong>niebla</strong>, bancos de bruma ahogan el pie de cada cresta: la lejanía se vuelve una sucesión de sombras chinescas, cada vez más pálidas, y en la montaña las cumbres más altas salen de la masa. El paisaje se desliza despacio, en <strong>paralaje</strong>: la lejanía apenas, el primer plano más, hacia un lado y luego hacia el otro (ajuste «El paisaje se desliza despacio», marcado por defecto). El botón <strong>◉</strong>, arriba a la derecha de la franja o de la pantalla completa, guarda el instante como <strong>foto del viaje</strong>: una línea en el Diario del día, con su miniatura, y el álbum «Viaje» del Questadex, que las reúne todas (también aparecen en el Ensueño y en el banco de montaje). En camino, la estrella <strong>☆</strong> de al lado guarda el viaje: el trayecto (destino, terreno, distancia) y su paisaje del momento (estación, clima, tiempo, hora, foto), en la lista de <strong>Viajes destacados</strong> de la portada; el Taller de aventuras los reutiliza. El <strong>modo lamparilla</strong> (Ajustes, desmarcado por defecto): mientras el paisaje está a pantalla completa, el iPhone no se pone en reposo; en horizontal y a la hora real, vela contigo (enchúfalo). Con ventisca, las cumbres blanquean una vez y media más rápido, hora a hora. El sol y la luna respiran en su halo, como el dado que brilla
            en un crítico: blanco por la mañana, amarillo a mediodía, anaranjado
            por la tarde, brasa al ocaso, plata de noche. Cada día tiene su
            aliento; algunos días el sol lanza largos rayos, algunas noches la
            luna, pálida, irradia dentro de un anillo. Tras un cielo cubierto o
            la niebla, aún se adivina. Las nubes tienen su forma: cúmulos que
            brotan sobre una base plana, cirros peinados muy alto, largas capas
            de los días grises, torres de tormenta; doradas por el alba y el
            ocaso, ribeteadas de plata bajo la luna. Pasan despacio, de lejos a
            cerca, dando tiempo a contemplarlas (más deprisa cuando sopla el
            viento). Cada alto hace avanzar el
            horizonte; mientras la Compañía se queda, no se mueve. Con la
            jornada cerrada, una hoguera brilla en el campamento, y el aire caliente
            tiembla sobre sus llamas. Contémplalo cuarenta y cinco segundos sin tocar nada: el canto del
            viaje sube despacio (una flauta, un arpa que camina, un tambor que
            marca el paso); desplázate y se apaga mientras los sonidos siguen. Encima: el
            día, el momento y el tiempo, luego el lugar o el terreno. Tócalo
            para contemplarlo en grande, solo, de arriba abajo de la pantalla; los
            sonidos del tiempo se oyen si los marcaste, y con buen tiempo los
            pájaros de día, los grillos de noche, la hoguera en el campamento.
            En el inicio, la casilla «Sonidos del paisaje» (desmarcada al
            principio) los trae por oleadas: de medio minuto a un minuto de
            sonido, luego de uno a tres minutos de silencio, y vuelven. Se
            vuelven discretos al desplazarte lejos del paisaje, y regresan al
            subir hacia él. El cielo, su curso y
            las crestas fractales vienen del motor de paisajes que Emmanuel
            escribió para la PicoCalc.
          </li>
          <li>
            <strong>Foto del día</strong> (opcional): en el Alba, o al partir
            de noche, «Foto del día» saca o elige una foto. Adorna la jornada
            con una banda: desliza el dedo para encuadrarla. La encuentras en la
            pantalla de inicio, en el diario, en Memoria y en «Anteriormente…».
            La copia de seguridad se la lleva.
          </li>
          <li>
            El título <strong>Diario</strong> de la pantalla de inicio pliega
            el diario; la app recuerda tu elección (ajuste «Diario abierto al
            llegar»).
          </li>
          <li>
            Cada gesta tiene su propio diario. La pantalla de inicio muestra el
            de la gesta en curso; los botones encima del diario abren el de
            otra gesta (✦ marca la gesta seguida).
          </li>
          <li>
            Tocar una línea del diario también abre{" "}
            <strong>En el diario</strong>: <strong>↑ Subir</strong> la coloca
            más tarde en la jornada, <strong>↓ Bajar</strong> más temprano (las
            más recientes están arriba). <strong>Borrar esta entrada</strong>{" "}
            quita la línea y lo que creó (un lugar, un PNJ, un objeto, monedas,
            un hilo, un combate y sus PX); la app muestra antes lo que se va a
            ir. El Alba y el Crepúsculo no se borran.
          </li>
          <li>
            ¿Una insignia tocada por error?{" "}
            <strong>Anular esta insignia</strong>, abajo de su pantalla, quita la línea que acaba de escribir y lo
            que creó, y la jornada vuelve a como estaba (en camino, allí mismo,
            en el mismo lugar). En todas partes salvo en el Alba y el Crepúsculo.
          </li>
          <li>
            <strong>Partir de noche</strong>: toca el Crepúsculo una segunda vez (al
            menos 10 segundos después). La jornada se reabre en plena noche; se
            pierde el Descanso largo. El siguiente Crepúsculo te devuelve al
            campamento.
          </li>
          <li>
            El tiempo se cuenta en jornadas y horas de viaje, nunca en
            kilómetros.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "pratique",
    icone: "noter",
    titre: "Questaria en la práctica",
    contenu: (
      <>
        <p>
          Nada como una partida para entenderlo. Sigue a Aldric, un guerrero, y
          a Ysolde, su compañera clériga, durante un día y una noche. En{" "}
          <em>cursiva</em>, lo que ocurre en tu cabeza; junto a un punto, la
          insignia que tocas y lo que responde la app.
        </p>
        <p class="contexte">Los nombres son inventados: pon los tuyos.</p>

        <h3>0. Antes de la primera partida: tus héroes</h3>
        <p>
          Una gesta siempre parte con al menos un héroe. Antes de la primera
          insignia, abre <strong>Grimorio › Comunidad</strong> y toca «Héroe
          nuevo». La ficha se rellena paso a paso: identidad,
          características, competencias, equipo, combate, armas, magia, notas.
          Solo el nombre es obligatorio; lo demás puede esperar.
        </p>
        <Recit>
          Aldric, guerrero humano, hijo de herrero. Ysolde, una clériga que
          dejó su templo para seguirlo. Dos fichas, dos «Acoger», y la
          Comunidad está lista.
        </Recit>
        <p class="contexte">
          ¿Se te ha olvidado? No pasa nada: si declaras una gesta sin ningún
          héroe, la app te detiene con «Nadie para partir». El botón «Crear un
          héroe» te lleva a la creación y luego te devuelve a tu gesta, con el
          título ya escrito y tu héroe ya marcado.
        </p>

        <h3>1. La mañana de la partida</h3>
        <Recit>
          Amanece sobre el valle. Aldric le prometió a maese Corvin, el
          barquero, encontrar al mensajero que nunca volvió de Altabruma.
        </Recit>
        <Geste b="aube">
          Todavía no hay gesta: la app te hace declarar una. La llamas «La
          deuda del barquero». En «¿Quién parte?», tus héroes de la Comunidad:
          Aldric e Ysolde, creados justo antes, ya están marcados. Partes.
        </Geste>
        <Geste b="aube">
          Al día siguiente y los demás, el Alba abre la jornada: «Tres mañanas
          posibles» para el tiempo (o <em>Sorpresa</em>), «¿Quién te acompaña
          hoy?» y, si quieres, la foto del día.
        </Geste>
        <Recit>
          Niebla fría, cielo bajo. Ysolde se sube la capucha: «Mal tiempo para
          los senderos del bosque».
        </Recit>

        <h3>2. En camino</h3>
        <Geste b="route">
          «Parto hacia…» Altabruma. A pie, una jornada de marcha según tus
          cuentas, terreno <em>bosque</em>, ritmo <em>normal</em>. La app te
          recuerda la regla: Desventaja en Sigilo a este ritmo. «¡En camino!»
        </Geste>
        <Recit>
          Cuatro horas de marcha. El sendero se estrecha. Mediodía: un alto.
        </Recit>
        <Geste b="route">
          Tocar Camino durante el viaje es hacer un alto. «¿Cuántas horas
          has viajado desde tu último alto?» Cuatro. Luego «¿Qué pasa?»: aparece un
          indicio, unos cuervos que dan vueltas sobre el mismo sitio.{" "}
          ¿<em>Acercarse</em>, <em>Evitar</em> o <em>Pasar de largo</em>?
        </Geste>
        <Recit>
          Aldric se acerca. Apartado del sendero, un cuerpo. La capa gris de
          los mensajeros del barquero.
        </Recit>

        <h3>3. Lo que se encuentra en un muerto</h3>
        <Geste b="trouvaille">
          «Tres hallazgos posibles», o una <em>Sorpresa</em>. Te quedas con una
          pista: un sello de cera roto. Anotas de dónde viene. Se une a tus
          pistas, lista para unirse a un hilo.
        </Geste>
        <Recit>
          Al mensajero no lo robaron. No lo mataron por su bolsa.
        </Recit>

        <h3>4. El Oráculo responde, se abre un hilo</h3>
        <Recit>
          ¿Quién ha hecho esto? No tienes ni idea. Pregunta al destino.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.oracle}
          </span>
          <span>
            <strong>Oráculo</strong> (pestaña Dados): «¿Sigue cerca el
            asesino?», probabilidad <em>Probable</em>. Respuesta:{" "}
            «<strong>Sí, pero…</strong>». Sí, pero ha huido: unas huellas
            frescas llevan hacia el pueblo.
          </span>
        </p>
        <Geste b="evenement">
          Esta respuesta lo cambia todo: la anotas de un solo gesto («Anotar la
          última respuesta del Oráculo») y la conviertes en{" "}
          <strong>★ momento clave</strong>. Brillará en el diario.
        </Geste>
        <Geste b="fil">
          Acaba de nacer una intriga. Abres un hilo: «El mensajero asesinado»,
          naturaleza <em>misterio</em>, y le unes el sello. A partir de ahora
          te seguirá día tras día, hasta que lo resuelvas.
        </Geste>

        <h3>5. Llegada al pueblo</h3>
        <Geste b="lieu">
          «Llego a…» Altabruma, <em>un lugar nuevo</em>. Las ideas te ayudan a
          pintarlo: un olor, un sonido, un detalle extraño. Te quedas con:
          postigos cerrados en pleno día.
        </Geste>
        <Geste b="rencontre">
          «Tres caras posibles», o una <em>Sorpresa</em>. Eliges a una
          posadera desconfiada, fijas su actitud, anotas lo que dice. Entra en
          tu libro de PNJ.
        </Geste>
        <Recit>
          «Anoche pasó un hombre de negro. Buscaba al mensajero del barquero».
          Aldric aprieta el puño sobre el sello roto.
        </Recit>
        <Geste b="fil">
          El hilo avanza. La app propone tres continuaciones: una
          complicación, una ayuda, una revelación. Eliges la revelación, que
          habla de tu posadera.
        </Geste>

        <h3>6. Las cosas se tuercen</h3>
        <Recit>
          A la salida del pueblo, unos gruñidos. ¿Las bestias del hombre de
          negro?
        </Recit>
        <Geste b="bestiaire">
          El generador de encuentros se abre en el Grimorio: una manada de
          lobos, a la medida del grupo. «Combatir» empieza la refriega:
          iniciativa, puntos de golpe, ataques, todo se lleva al día.
        </Geste>
        <Recit>
          Ysolde cae Derribada, Aldric aguanta. El último lobo huye cojeando.
        </Recit>
        <p class="geste">
          <span class="ico" aria-hidden="true">
            {ICONES.combat}
          </span>
          <span>
            <strong>Fin del combate · al diario</strong>: el combate queda
            anotado y los PX se reparten entre quienes lucharon.
          </span>
        </p>
        <Geste b="combat">
          ¿Has jugado un combate en tu cabeza, sin la refriega? Toca Combate
          después: los adversarios, quién luchó, los PX. El diario queda al
          día.
        </Geste>

        <h3>7. La noche</h3>
        <Geste b="crepuscule">
          «¿Dónde duermes?» Esta vez en el campamento, bajo los abetos. La
          guardia: «¿Qué pasa esta noche?» Un indicio: una rama cruje, muy
          cerca. ¿<em>Acercarse</em> o <em>Quedarse a cubierto</em>? Si las
          cosas se tuercen, «Se convierte en un combate».
        </Geste>
        <Recit>
          Al final, la noche es tranquila. Descanso largo: vuelven las
          fuerzas, Ysolde puede volver a rezar.
        </Recit>
        <Geste b="crepuscule">
          Luego, el balance. «El caos del Oráculo»: la jornada se ha
          descontrolado, +1. «Los hilos en suspenso»: el mensajero sigue
          esperando. «Una línea para mañana»:{" "}
          <em>El hombre de negro sabe que voy tras él.</em> ¿Y la gesta?
          Seguimos mañana.
        </Geste>

        <h3>8. Al día siguiente</h3>
        <Geste b="aube">
          «Anteriormente…» te devuelve la víspera y tu línea para mañana. La
          historia sigue exactamente donde la dejaste.
        </Geste>
        <Geste b="memoire">
          ¿Una semana sin jugar? Memoria te lo cuenta todo: la gesta, tus
          compañeros, los últimos hechos, los hilos abiertos. «¿Dónde estoy?»
          es la pregunta a la que responde.
        </Geste>

        <h3>9. Una noche en vela</h3>
        <Recit>
          Medianoche. Aldric no duerme: una luz se mueve en la torre en
          ruinas.
        </Recit>
        <Geste b="crepuscule">
          Toca el Crepúsculo una segunda vez, al menos 10 segundos después. La
          jornada se reabre en plena noche, sin Descanso largo. Todas las
          insignias funcionan como de día. El siguiente Crepúsculo te devuelve al
          campamento.
        </Geste>

        <h3>Cuando te atascas</h3>
        <ul>
          <li>
            Casi todas las insignias ofrecen <em>Sorpresa</em> o{" "}
            <em>3 propuestas</em>: toma, adapta o ignora.
          </li>
          <li>
            ¿Una pregunta sin respuesta? El <strong>Oráculo</strong>. ¿Te
            faltan las palabras? Sus botones de <strong>inspiración</strong>.
          </li>
          <li>
            ¿Se te olvidó tocar una insignia? Tócala ahora: el orden exacto
            importa menos que la historia. Una línea del diario se corrige
            tocándola.
          </li>
          <li>
            ¿Una regla? Grimorio, pestaña <strong>§ Reglas</strong>.
          </li>
        </ul>
        <p>
          La app propone, tú decides. Todo lo que saca no es más que una idea:
          si no encaja con tu historia, cámbiala.
        </p>
      </>
    ),
  },
  {
    id: "aventures",
    icone: "aventure",
    titre: "Las aventuras",
    contenu: (
      <>
        <p>
          Una <strong>aventura</strong> es una gesta escrita de antemano:
          capítulos que se suceden o se bifurcan, lugares, PNJ, hilos, pistas,
          tesoros y encuentros preparados. La juegas en solitario con tus
          insignias, la diriges como DJ en tu mesa o se la envías a otra
          persona. Todo empieza en el botón <strong>Aventuras</strong> de la
          pantalla de inicio.
        </p>
        <p class="contexte">
          Para descubrirla, toca «Añadir la aventura de ejemplo»: La deuda del
          barquero, cuatro capítulos y dos finales.
        </p>

        <h3>Jugar una aventura</h3>
        <ol>
          <li>
            Toca <strong>Jugar</strong>, elige tus héroes (o los héroes
            pregenerados del autor) y luego «Partir a la aventura».
          </li>
          <li>
            Aparecen la introducción y el primer capítulo. Cada anuncio se
            queda en pantalla hasta «Continuar».
          </li>
          <li>
            Juega con tus insignias, como siempre. Cuando la aventura ha
            preparado algo, la insignia lo propone en un marco naranja marcado
            con ❖: sus lugares en la insignia Lugar, sus personajes en la
            insignia Encuentro, lo que ha escondido en la insignia Hallazgo.
          </li>
          <li>
            No se enseña nada por adelantado: un lugar, un PNJ o una pista
            aparecen cuando llega su capítulo, y su texto se desvela cuando lo
            tocas.
          </li>
          <li>
            En la pantalla de inicio, la tarjeta de la aventura recuerda el
            capítulo y su objetivo. También propone los encuentros listos aquí:{" "}
            <strong>Combatir</strong> empieza la refriega.
          </li>
          <li>
            Algunos capítulos se encadenan solos (llegar a un lugar, encontrar
            una pista, ganar un combate). Si no, toca{" "}
            <strong>Objetivo cumplido</strong> y elige lo que ha pasado.
          </li>
          <li>
            En el último capítulo, «Terminar la aventura» da la última
            recompensa y cierra la gesta.
          </li>
        </ol>
        <p class="contexte">
          Las recompensas de un capítulo (PX, monedas) llegan al salir de él.
          La insignia Memoria te recuerda dónde estás.
        </p>

        <h3>Escribir una aventura</h3>
        <p>
          <strong>Escribir una aventura</strong> abre el Taller. Todo se
          guarda a medida que escribes: nada que recordar, nada que perder.
          Cinco pestañas:
        </p>
        <ul>
          <li>
            <strong>Presentación</strong>: título, gancho (visible antes de
            jugar, sin desvelar nada), nivel, introducción, objetivo.
          </li>
          <li>
            <strong>Capítulos</strong>: lo que pasa, el objetivo, las notas del
            DJ, la recompensa. Luego las <strong>continuaciones</strong>:
            «Cuando…», hacia qué capítulo y, si quieres, «Sola, si…» un
            acontecimiento (llegar a un lugar, conocer a un PNJ, encontrar una
            pista o un tesoro, ganar un encuentro). Un capítulo sin
            continuación es un final. Varias continuaciones forman una
            bifurcación. <strong>El viaje del capítulo</strong>: elige uno de tus
            viajes destacados; durante ese capítulo, el Camino lo propone ya
            listo (destino, terreno, distancia).
          </li>
          <li>
            <strong>Libros</strong>: lugares, PNJ, hilos, pistas, tesoros,
            encuentros. Para cada uno, «Disponible»: desde el principio o a
            partir de un capítulo, y a menudo «Dónde».
          </li>
          <li>
            <strong>Extras</strong>: héroes pregenerados copiados de tu
            Comunidad, y tus mapas del mundo, donde fijas los lugares de la
            aventura.
          </li>
          <li>
            <strong>Comprobar</strong>: la app señala un capítulo al que nada
            lleva, una continuación que no lleva a ninguna parte, una aventura
            sin final.
          </li>
        </ul>

        <h3>Compartir</h3>
        <p>
          <strong>Compartir</strong> crea un archivo <em>.questaria</em> para
          enviar por AirDrop, Mensajes o correo. Se lo lleva todo: capítulos,
          libros, criaturas propias, mapas y héroes pregenerados. Al otro lado,{" "}
          <strong>Recibir una aventura</strong> lo abre y lo añade a la
          biblioteca.
        </p>

        <h3>Como DJ</h3>
        <p>
          <strong>Leer como DJ</strong> muestra toda la aventura: los
          capítulos por venir, los secretos, las notas del DJ, los finales
          posibles. Un aviso protege a quien quiera guardar la sorpresa.
          Durante una partida, la tarjeta de la aventura en la pantalla de
          inicio también lleva allí.
        </p>
      </>
    ),
  },
  {
    id: "quetes",
    icone: "pause",
    titre: "Varias gestas",
    contenu: (
      <>
        <p>
          Solo se sigue una gesta a la vez; las demás esperan en pausa.
        </p>
        <ol>
          <li>
            En el <strong>Crepúsculo</strong>, elige <strong>Pausa</strong> en «¿Y
            la gesta?».
          </li>
          <li>
            En el siguiente <strong>Alba</strong>, la app pregunta qué haces
            esta mañana: retomar una gesta en pausa o empezar una nueva.
          </li>
          <li>
            Una gesta nueva puede estar <em>unida</em> a otra: el grupo se
            divide, un reencuentro, una continuación. Luego marca a quién
            parte.
          </li>
        </ol>
        <p>
          Cada héroe está en una sola gesta. Marcarlo en el Alba lo trae y lo
          saca de la otra. Cada gesta guarda su propio día, su estación y su
          tiempo. La <strong>Crónica</strong> (insignia Memoria) muestra el
          árbol de las gestas.
        </p>
      </>
    ),
  },
  {
    id: "grimoire",
    icone: "fiche",
    titre: "El Grimorio",
    contenu: (
      <>
        <p>Seis pestañas arriba, en forma de iconos:</p>
        <ul>
          <li>
            <strong>⚜︎ Comunidad</strong>: tus héroes. Creación en 8 pasos y
            luego una ficha viva: cada número se puede tocar y tira los dados.
            Los PG, los descansos, los PX y la subida de nivel se hacen allí.
            <p>
              <strong>El género</strong>: en el paso «¿Quién es?», Femenino,
              Masculino o Sin especificar. La clase y la especie concuerdan
              (una Enana Maga, una Elfa Paladina); sin especificar, conservan su
              nombre oficial. Los PNJ tienen la misma elección, en su ficha del
              libro.
            </p>
            <p>
              <strong>Intercambiar héroes</strong>: bajo la lista, «Exportar»
              te deja marcar los héroes que se van (los de la Comunidad ya
              vienen marcados) y crea un archivo: la ficha entera, los PX
              ganados y el retrato. El diario y las gestas se quedan aquí.
              «Importar» añade los héroes de un archivo así, en reposo: abre una
              ficha y «Volver a la Comunidad» para partir con ellos. Importar
              dos veces el mismo archivo da dos héroes. Los conjuros de un
              mundo viajan con el archivo de ese mundo.
            </p>
          </li>
          <li>
            <strong>♞︎ Bestiario</strong>: las criaturas del SRD y las tuyas,
            ordenadas por mundo. El «+» junto al número de criaturas crea una;
            el generador propone encuentros a la medida de tus héroes. El dado
            ⚄ saca una criatura al azar para un VD, en los mundos marcados
            (solo el SRD por defecto); en su ficha, «Combate de gesta» o
            «Combate libre».
            <p>
              <strong>Mundos</strong>: el botón «Mundos» enumera los tuyos, con
              sus criaturas, sus conjuros y sus objetos mágicos. Renómbralos,
              compártelos en un archivo, bórralos o importa un mundo recibido:
              QuestMonster, Heroes &amp; Dragons, Dragons… Un archivo sustituye
              lo que trae (sus criaturas, sus conjuros, sus objetos mágicos) y
              deja el resto del mundo en su sitio. Puedes elegir varios
              archivos a la vez: la app los enumera, indica cuáles ya existen y
              cuáles no se pueden leer, y luego «Importarlo todo» los hace
              entrar uno tras otro. Los héroes y los objetos mágicos también se
              importan desde varios archivos.
            </p>
            <p>
              <strong>PG y daño fijos</strong>: al escribir una criatura, «—»
              como número de dados da unos PG fijos (el bonificador solo: «40
              PG») o una línea de daño fijo («1 de daño perforante»). Es el
              caso de los espíritus invocados, cuyos valores dependen del nivel
              del conjuro.
            </p>
            <p>
              <strong>El retrato</strong>: arriba a la derecha de cada ficha, un
              marco dorado espera su foto. Toca la cámara para poner una: tu
              miniatura, un boceto, la mesa de juego, lo que quieras, cuando
              quieras; la foto se recorta en cuadrado. Toca el retrato para
              verlo en grande, cambiarlo o quitarlo. En la lista, una criatura
              con retrato tiene el nombre en naranja. Los retratos van en tu
              copia de seguridad.
            </p>
            <p>
              <strong>Los vídeos</strong>: la misma cámara graba también un vídeo
              corto, allí donde haya un marco (criaturas, héroes, PNJ, lugares,
              objetos, altos, acontecimientos, Acciones, mazmorras, aventuras, gestas).
              También puedes importar uno desde tus fotos o tus archivos: MP4 o
              MOV (los del iPhone, H.264 o HEVC) se leen en todas partes; en el
              ordenador también vale WebM, y el MP4 en H.264 es lo más seguro.
              Un vídeo largo sirve: eliges dónde empezar.
              Elige de 1 a 10 segundos; queda mudo y cuadrado, y anima el marco:
              un retrato vivo. Su primera imagen sirve de foto (Questadex,
              Ensueño). En grande, sus ajustes: <em>Una vez</em>,{" "}
              <em>En bucle</em> o <em>Bucle fundido</em>, donde las últimas
              imágenes se funden con las primeras y la costura desaparece; el
              cursor ajusta la duración del fundido (0,5 s por defecto). En el
              Diario, un acontecimiento o una Acción con foto o vídeo muestra una
              miniatura, animada; tócala para agrandarla.
            </p>
            <p>
              <strong>Mis notas</strong>: al pie de cada ficha, también las del
              SRD, te espera una zona plegada. Apunta lo que sabes de la
              criatura, dónde se la cruzó tu compañía, qué funcionó contra ella.
              Se guarda sola; vaciar el campo borra la nota. Una ficha con nota
              la abre por sí misma. Las fichas de conjuros y de objetos mágicos
              tienen la misma libreta. Tus notas se quedan en este dispositivo y
              van en tu copia de seguridad, nunca en los universos que compartes;
              siguen a la ficha en los tres idiomas. Bajo el texto, «＋ Foto o
              vídeo» añade un álbum a la nota: tus fotos, tus dibujos, vídeos
              cortos (de 1 a 10 segundos, en bucle fundido), hasta 24. Toca una
              miniatura para ampliarla, pasar a la siguiente o quitarla; la ✕ en la esquina de cada miniatura la quita de un toque.
            </p>
            <p>
              <strong>Categorías</strong>: en la ficha, el color del nombre
              indica la talla del monstruo, como la rareza de una carta. Gris
              para uno común (VD 0 a 1), verde poco común (2 a 4), azul raro (5
              a 10), morado muy raro (11 a 16), dorado legendario (VD 17 o más,
              o con acciones legendarias).
            </p>
            <p>
              <strong>La lista, por letras</strong>: las criaturas se ordenan
              bajo grandes letras (A, B, C… y luego «#» para las cifras y los
              signos). Todas están cerradas al principio; toca una letra para
              abrirla y se queda abierta, incluso al reiniciar la app. Una
              búsqueda por nombre, o una lista corta, se muestran enseguida. El
              Bestiario recuerda el mundo elegido y se reabre en él; al volver
              de una ficha, encuentras la lista donde la dejaste.
            </p>
            <p>
              <strong>Ficha plegada</strong>: Rasgos, Acciones y las
              secciones siguientes están cerradas al principio; toca un título
              para abrirlo. El ajuste «Fichas plegadas» las deja abiertas si lo
              prefieres.
            </p>
            <p>
              <strong>Partir de…</strong>: al crear, bajo el mundo, «Partir de
              una criatura existente» lo rellena todo a partir de una criatura
              del bestiario (un Dragón rojo anciano para tu Smaug). Cambia el
              nombre y lo que quieras: el original queda intacto. Si la
              criatura de origen tiene una foto de retrato, un vídeo, una nota
              o fotos y vídeos en sus notas, el recuadro «Herencia» pregunta si
              quieres heredarlos: «Sí, la herencia» copia sus notas completas
              (texto, fotos, vídeos) y su foto de retrato en la nueva criatura
              al guardar; «No, solo la ficha» toma solo la ficha. Son copias:
              una nunca toca a la otra. Tus criaturas
              se escriben en el idioma de la app, como el SRD en ese idioma;
              una criatura escrita en un idioma se lee en los demás.
            </p>
            <p>
              <strong>La descripción</strong>: en la identidad, bajo el
              alineamiento, un campo libre para decir quién es la criatura, de
              dónde viene y cómo interpretarla (una línea en blanco separa dos
              párrafos). Aparece al principio de la ficha, encima de los Rasgos,
              y viaja con el mundo en su archivo. Las 330 criaturas del SRD
              también tienen la suya: el SRD no la da, así que Questaria las ha
              escrito, en los tres idiomas. Partir de una criatura conserva su
              descripción.
            </p>
          </li>
          <li>
            <strong>❖ Questadex</strong>: la colección de tus fotos, criaturas
            numeradas y álbumes (ver «El Questadex»).
          </li>
          <li>
            <strong>✥ Atlas</strong>: todos tus mapas, una puerta por mundo
            (ver «El Atlas y los mapas»).
          </li>
          <li>
            <strong>Tus propios nombres</strong>: al crear un héroe, un
            antagonista o una criatura, el paso de las características pregunta
            «¿Renombrar las características y las habilidades?». Conserva los
            nombres habituales o pon los tuyos: tres letras para la abreviatura
            (MUS en lugar de Fue), el nombre completo (Músculo) y un nombre nuevo
            para cada habilidad que quieras (Sombra en lugar de Sigilo). Solo
            cambian los nombres: por debajo siguen siendo Fuerza, Destreza… con
            las mismas reglas, cálculos y tiradas. Un campo vacío conserva el
            nombre habitual; editar la ficha permite volver a ello.
          </li>
          <li>
            <strong>⚜︎ Antagonistas</strong>: un enemigo único que vuelve
            (Auril, Smaug…). El «+» del Bestiario y luego «Un antagonista»
            proponen dos caminos: <em>Como un héroe</em> (el mismo mago, más su
            mundo y su VD; «Combatir» lo lleva a la refriega) o{" "}
            <em>Como una criatura</em> (un monstruo, con la casilla
            «Antagonista» marcada). En la ficha de una criatura, «Convertirlo en
            antagonista» crea una copia con tu nombre. Un antagonista monstruo
            entra solo en un combate, nunca como «Smaug 2», y{" "}
            <strong>conserva sus heridas</strong> de un combate a otro (salvo en
            combate libre); su ficha muestra sus PG, y «Recuperación completa» los
            devuelve al máximo. El sorteo al azar nunca lo propone. Derrotado a
            0 PG, aporta los PX de su VD. En la lista, los antagonistas tienen su
            sección, «⚜︎ Antagonistas», cerrada como las letras: tócala para
            desplegarla (una búsqueda por el nombre la abre sola). Dentro, se
            ordenan alfabéticamente, héroes y criaturas mezclados, bajo sus
            propias letras A, B, C… que se despliegan una a una, como las de las
            criaturas.
          </li>
          <li>
            <strong>✧ Conjuros</strong>: el compendio de conjuros. En la ficha
            de un lanzador, elige tus conjuros y luego lánzalos: la app cuenta
            los espacios y la concentración. Cuando un conjuro trae una
            criatura (el corcel de Hallar corcel, el espíritu dracónico…), su
            nombre subrayado en el texto abre su perfil de juego:
            características, acciones, dados que tirar con un toque.
            <p>
              <strong>La lista, por letras</strong>: como en el Bestiario, los
              conjuros se ordenan bajo grandes letras, todas cerradas al
              principio; una letra abierta se queda abierta. Están todos los
              conjuros, incluso los de un libro de mil. Una búsqueda por
              nombre, o una lista corta, se muestran enseguida. El compendio
              recuerda el mundo elegido y, al volver de una ficha, encuentras
              la lista donde la dejaste.
            </p>
            <p>
              <strong>Tus conjuros</strong>: «+» y luego «Un conjuro» crea uno,
              guardado en un mundo («Dragons», «Heroes &amp; Dragons»…), como
              las criaturas. «Partir de un conjuro existente» lo rellena todo a
              partir de otro; en la ficha de un conjuro, «Crear un conjuro a
              partir de este» hace lo mismo. Dale sus dados (8d6 de fuego, +1d6
              por nivel de espacio, rayos, curación…): la vista previa los
              muestra en cada nivel y los tira con un toque mientras escribes.
              Los tuyos llevan el punto y el nombre de su mundo; las fichas de
              mundo del compendio muestran solo los del SRD, o solo los de un
              libro: ves de un vistazo lo que aporta.
            </p>
            <p>
              <strong>Los dados de un conjuro lanzado</strong>: cuando un héroe
              lanza un conjuro, su botón muestra los dados ya calculados para
              él, según el espacio elegido y su nivel. Se pueden sumar dos
              modificadores, si el conjuro lo dice: el de lanzamiento de
              conjuros («1d8 + 3 de curación» para Curar heridas) o, para un
              conjuro que se maneja como un arma (una hoja psíquica, por
              ejemplo), el mejor entre su Fuerza y su Destreza. Este último
              tiene también su botón Ataque: competencia + ese mismo
              modificador. Se respetan los dados que suben «cada dos niveles»
              (Hoja de fuego). Un conjuro sin dados conocidos se tira desde su
              texto; añade tu bonificador en la bandeja, la regla de oro
              siempre lo permite.
            </p>
            <p>
              <strong>Los héroes</strong> solo aprenden los conjuros del SRD
              por defecto; al elegir conjuros, toca la ficha de un mundo para
              abrir sus conjuros a tus héroes. Un conjuro se modifica o se borra
              desde su ficha; borrado, sale de los libros de conjuros.
              Compartir un mundo se lleva sus conjuros con sus criaturas.
            </p>
            <p>
              <strong>Como el Bestiario</strong>: las fichas de mundo filtran
              el compendio, «Mundos» abre la misma pantalla que en el Bestiario
              (renombrar, compartir, importar, borrar) y «+» propone «Un
              conjuro» o «Un libro de conjuros (archivo)». Un libro añade sus
              conjuros al mundo que nombra, sin tocar sus criaturas; un archivo
              de criaturas, al revés, deja sus conjuros en su sitio. Así se
              añaden libros de saber a Questaria.
            </p>
          </li>
          <li>
            <strong>⚔︎ Combate</strong>: iniciativa, turnos, los PG de cada
            uno. El daño tirado se aplica con un toque; al final, el combate
            queda anotado en el diario.
            <p>
              <strong>También fuera de combate</strong>: bajo una tirada de
              daño o de curación, «Fuera de combate: ¿sobre quién?» propone los
              héroes activos de tu Comunidad. El Paladín lanza Curar heridas
              desde su ficha, tocas a Safa y sus PG vuelven a subir, incluso
              desde 0. Un conjuro de curación llega ya en modo «curación». Una
              trampa o una caída: tira los dados y pon el daño sobre la víctima.
            </p>
            <p>
              <strong>Asaltos</strong>: «Iniciativa de todos» ordena la lista y
              luego «Empezar el asalto 1» enmarca al primero en actuar.{" "}
              <strong>Siguiente turno</strong> pasa al siguiente (aunque no
              pueda hacer nada), salta las criaturas caídas, mantiene a los
              héroes caídos (sus tiradas de salvación contra la muerte) y
              cuenta los asaltos. El combate anotado en el diario dice «en N
              asaltos».
            </p>
            <p>
              <strong>Ataques</strong>: héroe, monstruo o conjuro, cada tirada
              de ataque propone su <strong>Daño</strong> justo debajo, doblado
              en un crítico. El daño de un monstruo se lee en su texto, con su
              tipo («1d4 + 2 perforante»), y se suma el daño que anuncia con
              «más». En combate, el ataque de un monstruo se compara con la CA
              de los héroes en juego: la bandeja dice a quién impacta («Impacta
              a Lyra (CA 12) — no a Aldric (CA 17)») y el Daño solo llega si
              impacta al menos a un héroe. Un 20 natural impacta a todos, un 1
              natural a nadie. Te toca saber a qué héroe ataca el monstruo:
              tiras el daño y luego lo aplicas al objetivo con un toque.
            </p>
            <p>
              <strong>La ficha de un combatiente</strong>: la barra de arriba
              abre ESE combatiente («Kobold 2», no los dos). Una banda al
              principio de su ficha muestra sus PG del momento, que siguen cada
              golpe, con − 5, − 1, + 1, + 5. A 0 PG, queda «☠ Fuera de
              combate», en su ficha y en la lista.
            </p>
            <p>
              <strong>Bandos</strong>: «⇄ Contigo» convierte a una criatura o
              a un antagonista en aliado; no aporta PX ni se los lleva.{" "}
              <strong>Combate libre</strong> (una casilla que marcar antes del
              primer combatiente): para entrenar o enfrentar a dos monstruos,
              bando ◆ contra bando ◇. No se anota nada y, al final, todas las
              fichas vuelven a estar como antes (PG, conjuros, recursos,
              concentración).
            </p>
            <p>
              <strong>Questamático</strong>: el combate que se juega solo
              (botón junto a «Iniciativa de todos»). Antes de lanzarlo: quién juega solo
              (todos por defecto; desmarca a un héroe para jugarlo tú), la regla
              de oro (de −5 a +5 a las tiradas de ataque de cada bando) y la
              velocidad. Luego una acción por pantalla: el d20 que rueda, «14 +
              4 = 18 contra CA 16», impacto o fallo (20 natural: crítico, dados
              dobles; 1 natural: fallo), los dados de daño y los PG que bajan.
              Cada uno apunta con táctica: remata al más herido si puede, si no
              golpea al azar entre los que siguen en pie, nunca a un héroe ya
              en el suelo. Las criaturas usan los ataques de su ficha (y sus
              ataques múltiples), los héroes sus armas (y el Ataque adicional);
              un héroe que ha preparado Curar heridas o Palabra de curación
              levanta antes a un aliado caído, gastando un espacio. Un héroe en
              el suelo hace sus tiradas de muerte. Reproducción lenta, normal o
              rápida, pausa, «Siguiente» para avanzar a tu ritmo, «Retomar el
              control» para volver al seguimiento. El combate se detiene cuando
              cae un héroe (continuar, retomar el control o huir) y en tu turno
              si juegas a un héroe. Todo cuenta como si se jugara a mano: PG en
              las fichas, luego «Terminar y anotar el combate» (PX al final); en
              combate libre, no queda nada. El combate libre también sirve para
              un duelo (dos dragones, una apuesta): pasa a uno de ellos al bando
              ◆ con «⇄», lanza, y el final anuncia el bando ganador y quién sigue
              en pie.
            </p>
          </li>
          <li>
            <strong>§ Reglas</strong>: el SRD en el bolsillo. Cómo jugar,
            creación de personajes, orígenes del personaje, dotes, equipo,
            conjuros, el glosario de reglas, la caja de herramientas de juego
            (viajes, venenos, trampas, encuentros) y los objetos mágicos de la
            A a la Z. Una búsqueda que ignora las tildes, marcadores (☆) y
            dados que se tiran con un toque. Entre los objetos legendarios
            duermen dos objetos que el SRD no conoce, marcados ✦ Questaria: «El
            cuaderno de Questaria» y «El anillo de la Questaberga», la ciudadela
            voladora que se guarda en un anillo y cruza las largas distancias
            un campamento cada vez.
          </li>
          <li>
            <strong>Objetos mágicos por mundo</strong>: la lista se ordena como
            el compendio de conjuros, por letras plegables, con la búsqueda y
            la rareza. El SRD (y sus objetos ✦ Questaria) es la base; abajo,
            «Añadir objetos mágicos (archivo)» importa los de un libro a su
            mundo (el mismo que sus criaturas y sus conjuros), y aparece arriba
            una ficha por mundo. Estos objetos se encuentran con la búsqueda
            de las Reglas, admiten un marcador ☆, viajan en la copia de
            seguridad y al compartir el mundo, y se van con él si se borra. En
            la Comunidad, en el paso Equipo, «Añadir un objeto mágico» los
            propone, ordenados por mundo: el objeto llega mágico, sintonizado
            si lo requiere, con sus bonificadores a la CA y a las tiradas de
            salvación para el Anillo de protección y la Capa de protección.
          </li>
          <li>
            En toda la app (reglas, conjuros, rasgos, monstruos), los términos
            subrayados con puntos (Agarrado, Descanso largo, Ventaja…) abren su
            definición con un toque.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "carte",
    icone: "carte",
    titre: "El Atlas y los mapas",
    contenu: (
      <>
        <p>
          El <strong>Atlas</strong> (Grimorio, pestaña ✥, o el botón Atlas de
          la pantalla de inicio) reúne todos tus mapas. Cada mundo es una
          puerta: detrás, sus mapas, ordenados por familia: Mundo, Regiones,
          Ciudades, Mazmorras, Planos, Otros. Como para los monstruos y los
          conjuros, el mundo es la entrada a todo lo que le pertenece.
        </p>
        <ul>
          <li>
            <strong>Añadir un mapa</strong>: abre la puerta de un mundo y luego
            «Añadir un mapa». Elige su nombre, su familia y la imagen desde
            Archivos o Fotos; se queda en el móvil y se abre sin conexión.
          </li>
          <li>
            <strong>Importar varios mapas</strong>: en la misma pantalla, elige
            el mundo y la familia y luego selecciona todas las imágenes a la
            vez. Cada una se convierte en un mapa con el nombre de su archivo
            («03_la-torre_del-mago.jpg» da «03 la torre del mago»), en el orden
            de los nombres. Un contador sigue la importación; una imagen
            ilegible se señala sin detener las demás. Las renombras después si
            hace falta, en la ficha ⚙︎.
          </li>
          <li>
            <strong>Reanudar</strong> vuelve a abrir el mapa de la gesta seguida
            (o el último consultado). Tocar un mapa del Atlas lo abre a
            pantalla completa; el botón <strong>✥</strong> de arriba a la
            izquierda te devuelve a la puerta de su mundo, y las fichas pasan de
            un mapa a otro del mismo mundo.
          </li>
          <li>
            La <strong>ficha</strong> de un mapa (⚙︎): nombre, mundo, familia,
            notas y la imagen que sustituir. Borrar un mapa te deja en su
            mundo: se abre el mapa siguiente o, si no queda ninguno, la puerta
            del mundo en el Atlas.
          </li>
          <li>
            Un dedo desplaza, dos dedos hacen zoom, dos toques rápidos acercan
            un punto.
          </li>
          <li>
            <strong>Ornamentos</strong>: la rosa de los vientos arriba a la
            derecha, la cartela abajo a la izquierda (nombre, mundo y la cuenta
            «3 / 5 descubiertos»), la escala abajo a la derecha si la ficha da
            el ancho real del mapa en kilómetros. Tocar la cartela abre la
            leyenda. El ajuste «Ornamentos» de los Ajustes los quita para ver el
            mapa desnudo.
          </li>
          <li>
            <strong>Un punto por descubrir</strong> (Fijar, arriba de la
            lista): un lugar del que has oído hablar, todavía fuera de tu
            libro. Aparece como un círculo dorado; tócalo y luego
            «¡Descubierto!» cuando la Comunidad llegue allí. Un lugar nunca
            visitado aparece en gris.
          </li>
          <li>
            <strong>Exploración</strong>: cada mapa cuenta sus lugares visitados
            y sus puntos descubiertos; el Atlas los suma por mapa y por mundo.
          </li>
          <li>
            <strong>⟿ El trazado del viaje</strong>: una línea naranja une los
            lugares del mapa en el orden en que los visitó la gesta seguida. El
            botón ⟿, abajo a la izquierda, lo oculta o lo muestra.
          </li>
          <li>
            <strong>Tierras desconocidas</strong> (ficha ⚙︎, desactivado por
            defecto): un viejo pergamino cubre el mapa y se levanta alrededor de
            los lugares visitados, los puntos descubiertos, el lugar del día y a
            lo largo del trazado. Desmárcalo para disfrutar del mapa entero.
          </li>
          <li>
            <strong>Fijar</strong>: elige un lugar de tu libro y luego toca el
            mapa donde se encuentra. El botón <strong>En el mapa</strong> de la
            insignia Lugar hace lo mismo con el lugar al que llegas.
          </li>
          <li>
            <strong>⚔ Mapas de batalla</strong>: su puerta está aparte, bajo los
            mundos. Son tus mapas tácticos de combate, ordenados por terreno
            (Nieve, Bosque, Mazmorra…); importar varios mapas también funciona
            allí. Aquí no hay lugares ni viajes: hay <strong>fichas</strong>.
            «⬤ Ficha» crea una: su nombre (con un «Goblin» ya colocado, el
            siguiente será «Goblin 2»), lo que se escribe en el disco («G2»,
            propuesto solo), su bando (Héroe azul, Aliado verde, Enemigo rojo,
            Neutral gris) y su tamaño; luego toca el mapa para colocarla.
            Arrástrala con el dedo para moverla, el mapa no se mueve. Tocar una
            ficha muestra su nombre y su ficha: Derribado (en gris y tachado),
            De pie, Modificar, Quitar. En la ficha ⚙︎, el número de casillas a
            lo ancho da a las fichas su tamaño real: Pequeño y Mediano una
            casilla, Grande 2 × 2, Enorme 3 × 3, Gargantuesco 4 × 4; sin ese
            número, son discos legibles con cualquier zoom. Abajo, el contador
            de <strong>asaltos</strong> (− y +), y <strong>↺</strong> pone el
            mapa a cero: todas las fichas quitadas, de vuelta al asalto 1, para
            un nuevo combate. Todo queda guardado: el mapa de batalla
            conserva tu combate donde lo dejaste. No está unido a nada: es un
            tablero tuyo, no el combate de la app.
            Salvo en modo grimorio, durante un combate: ahí puede convertirse
            en el mapa de batalla del combate (ver Ajustes → Modo grimorio).
          </li>
          <li>
            El lugar del día late en naranja: <strong>◎ Aquí</strong> te
            devuelve a él. La insignia Camino tiene un botón{" "}
            <strong>Ver el mapa</strong> para elegir tu destino.
          </li>
          <li>
            La copia de seguridad guarda tus mapas, sus fichas, sus miniaturas y
            tus chinchetas, no las imágenes grandes (demasiado pesadas). Tras
            restaurar en otro móvil, la app te pide que vuelvas a elegir la
            imagen.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "donjon",
    icone: "donjon",
    titre: "La Mazmorra",
    contenu: (
      <>
        <p>
          El botón <strong>Mazmorras</strong> de la pantalla de inicio abre un
          dungeon crawler a la antigua, en alambre verde (o naranja, a elegir
          en los Ajustes): el equivalente digital del tablero de Questaria. Te
          mueves casilla a casilla por un laberinto, visto de frente, como en
          los juegos de los años 80.
        </p>
        <ul>
          <li>
            <strong>Moverse</strong>: ▲ avanzar, ▼ retroceder, ↶ y ↷ girar, ⇤ y
            ⇥ dar un paso lateral. O desliza el dedo sobre la vista (arriba,
            abajo, izquierda, derecha). Con teclado: las flechas, o WASD.
          </li>
          <li>
            <strong>La posición</strong> aparece justo encima de la vista: «Pos
            12/07 · Dir Norte» (con «Niv 2» si hay varios niveles), la columna
            y luego la fila, contadas desde 0 como en el editor y el CSV. El
            ajuste «Mostrar la posición y la dirección» la oculta.
          </li>
          <li>
            <strong>El mapa</strong> muestra las casillas ya vistas, los cofres
            (dorado) y las escaleras (azul).
          </li>
          <li>
            <strong>El exterior</strong>: una mazmorra también puede jugarse a
            cielo abierto, o mezclar piedra y naturaleza. Los setos dibujan
            muros de verdor recortado, a media altura y de copa redondeada; los
            árboles (a veces muertos, solo ramas), las rocas y el agua, en losas
            azules en el suelo, cortan el paso sin ocultar lo que hay detrás; bajo el cielo abierto se ve lejos,
            incluso sin antorcha, y arriba no hay techo, sino estrellas. Una entrada de cueva baja al nivel de abajo, como
            una escalera. El agua se cruza a nado: Nadar pide una tirada de
            Atletismo CD 10; si se falla, la corriente os devuelve a la orilla.
            En el editor son seis pinceles más; en el mapa, colores propios.
          </li>
          <li>
            <strong>El tiempo</strong>: bajo el cielo abierto hace el tiempo del
            día de tu búsqueda (sin búsqueda, el de la estación). La lluvia
            cae, la tormenta relampaguea y truena (si el sonido está activo),
            el viento arrastra hojas, la nieve blanquea el suelo con relieves
            turquesa, la niebla se traga la lejanía, la ola de calor hace
            temblar el aire. Vela la vista: 4 casillas con lluvia o tormenta,
            3 con nieve, 2 con niebla. Con nieve, el agua se hiela: Cruzar el
            hielo pide una tirada de Acrobacias CD 10; si se falla, se vuelve a
            la orilla. Cada tiempo tiene además su fondo sonoro, creado sin
            ningún archivo: la lluvia que susurra y repiquetea, el trueno que
            retumba, el viento a ráfagas, la nieve que todo lo amortigua, las
            gotas en la niebla, las cigarras de la ola de calor. Cada tiempo se
            puede desmarcar en los Ajustes, y los sonidos también.
          </li>
          <li>
            <strong>Tres maneras de tener una mazmorra</strong>: al azar
            (pequeña, mediana o grande, bajo tierra, en un bosque, en un
            laberinto de setos o en ruinas en el bosque, con salas, cofres, trampas, escaleras
            y, a menudo, un pasadizo secreto hacia una cámara); un archivo CSV
            en el formato de la PicoCalc (0 pasillo, 1 muro, y también 2 cofre,
            3 trampa, 4 escalera, 5 entrada (una o varias), 6 escala de mano, 7
            pasadizo secreto, y fuera 8 seto, 9 árbol, 10 roca, 11 agua, 12 cielo abierto, 13 entrada de cueva, 14 muro libre; una línea «---» entre dos niveles; hasta 100 ×
            100); o dibujada en una cuadrícula, casilla a casilla. «CSV» la
            exporta en ese mismo formato: solo la geometría, sin los
            disparadores, los lugares ni la población (se quedan en la copia
            de seguridad). Quien la importe la poblará.
          </li>
          <li>
            <strong>La ciénaga</strong> (Beta): un estilo de mazmorra al azar, solo pequeña o mediana. Un
            linde de árboles muertos y juncos alrededor; dentro, caminos de tierra firme entre el agua
            estancada, los juncos, algunos árboles y rocas. El agua se cruza a nado, como en otros sitios; los
            juncos y los árboles, nunca.
          </li>
          <li>
            <strong>🏔 Naturaleza</strong> (Beta): caminar en primera persona por un relieve, como el Horizon
            Engine del PicoCalc. El relieve sale al azar con cada nueva mazmorra (pequeño, 65 × 65 casillas,
            1,3 km; o grande, 129 × 129, 2,6 km), o se lee de un archivo CSV de alturas («Relieve CSV»: números
            de 0 a 255, n líneas de n valores, o un valor por línea). Se parte del punto A; a lo lejos, la torre
            del punto B y su fuego, que se ve por encima de las colinas. La brújula, arriba, muestra su
            dirección y su distancia; «Mapa» abre el pequeño mapa del relieve. Se camina como en la mazmorra:
            ▲ ▼ un paso (20 m), ↶ ↷ un doceavo de vuelta, ⇤ ⇥ un paso lateral; un dedo mantenido en una flecha
            hace caminar sin parar (con teclado: flechas, WASD, A y E). El agua, la roca de las cumbres y el
            borde del mundo detienen el paso. El cielo sigue la hora del teléfono: sol, luna, estrellas. Los
            monstruos errantes aparecen la mitad de veces que en la mazmorra. Alcanzar el fuego queda anotado
            en el Diario. «CSV» exporta el relieve.
          </li>
          <li>
            <strong>🎈 El zepelín</strong> (Beta, 6.61): al crear una Naturaleza se eligen de 1 a 4 niveles; forman
            un solo gran país, ordenado en cuadro como el mar (se pasa de uno a otro a pie, sin borde); con tres
            niveles, el cuarto restante es un mar interior. Un zepelín de los años locos está amarrado cerca del
            punto A: se le ve flotar sobre la hierba, y está en el mapa. Caminar hasta él propone «Embarcar»:
            se toma el mando ya en el aire, hacia 100 m, visto desde atrás (6.80.2). En vuelo, en
            3D, visto desde atrás: ↶ ↷ (mantenidos) lo hacen virar, ▲ ▼ regulan los motores (12, 24, 40 km/h:
            estamos aquí para soñar), y sigue el relieve desde lo alto. Deslizar sobre la vista hace girar la
            cámara; «Vista trasera» la devuelve. «Posarse» lo deja en tierra firme (ni agua ni rocas); posado,
            «Despegar» o «Desembarcar»: se sigue a pie, el zepelín queda amarrado donde se dejó, y se retoma
            cuando se quiera. El cielo sigue la hora, y el tiempo del día vale también allá arriba (nubes,
            lluvia, niebla). El mapa del país, dibujado por la aplicación como un mapa de atlas (tintas de
            altitud, relieve sombreado, nieves eternas, curvas de nivel, bosques, rosa de los vientos, cartela,
            escala), está en el Atlas y a pantalla completa («Mapa», zoom ×1, ×2, ×4): se ven el fuego, el zepelín
            y la Compañía. Requiere WebGL.
          </li>
          <li>
            <strong>🛡️ La Compañía en marcha</strong> (6.62): el Paladín, Safa y Vesper, en sprites animados (cinco
            imágenes por paso), caminan despacio por el panel del viaje, de un extremo a otro, frenan, se dan la vuelta
            y vuelven a partir, al ritmo del paralaje; la noche los oscurece. En el campamento, descansan. En la
            Naturaleza se les ve de espaldas en primer plano: caminan cuando caminamos. Ajustes: «La Compañía camina»
            (marcado por defecto; desmarcado, el paisaje solo). En el zepelín, «Aleta» pinta una imagen a elección en
            cada lado de la aleta superior (una imagen del teléfono o una foto hecha en el momento, recortada en
            rectángulo al centro, ribeteada de oro); «Quitar» devuelve la pintura original.
          </li>
          <li>
            <strong>⚔ Dar vida a un combate de gesta</strong> (Beta, 6.63): un combate anotado en gesta guarda ahora la
            crónica de su refriega. En su ficha de combate (al final, o más tarde desde el Diario), «Dar vida a este
            combate» lo convierte en un combate vivo: cada asalto, cada golpe, cada curación, cada fallo, cada caída,
            y luego el desenlace. Se abre el taller (Dados · Sueño · banco de montaje): se recorre momento a momento
            (◀ ▶, o el friso), con calma, y se ponen en cada uno sus secuencias, fotos y subtítulos; todo se guarda a
            cada gesto. «Ilustrar» reabre el taller de cualquier combate vivo. Un combate sin crónica (anotado a mano)
            solo tiene su inicio y su desenlace. Ajustes: «El scroll de la portada» (desmarcado por defecto) devuelve
            el texto que desfila donde Questaria saluda; sin él, la portada desnuda.
          </li>
          <li>
            <strong>✨ Los efectos del banco de montaje</strong> (6.64): cada plano tiene una sola entrada «Efectos», que
            se abre y se cierra (cerrada, dice los que están encendidos). Allí se combinan: el <em>cine mudo</em> (blanco
            y negro algo sepia y contrastado, a 18 imágenes por segundo: rayas verticales que nacen y mueren, polvo,
            pelos, grano, parpadeo, la imagen que baila en el proyector, la viñeta quemada), el <em>blanco y negro</em>,
            el <em>Polaroid</em> (negros lechosos elevados hacia el verde azulado, luces cálidas, contraste suave, ligero
            viñeteado) y la <em>viñeta</em>. El HUB effect y el Demo Quest effect también están (uno u otro). Todo se ve
            en la proyección como en la película exportada.
          </li>
          <li>
            <strong>Preparar lugares de antemano</strong> (6.65): en el Libro de lugares, «Preparar un lugar» crea un
            lugar sin haber estado allí (nombre, tipo, tamaño de una isla, agua, clima; el resto en su ficha). Queda
            «nunca visitado». Con la insignia Camino, tus lugares se proponen bajo el destino (los que contienen lo que
            escribes; ✦ marca un lugar preparado); al llegar, la insignia Lugar lo reconoce: «Llegada a … por primera
            vez».
          </li>
          <li>
            <strong>Pantalla negra, botones mudos</strong> (6.65): en iPhone, Safari puede dejar tus datos dormidos sin
            avisar. Questaria comprueba ahora que responden, al arrancar, al volver a la app y al primer toque tras un
            rato; si no, los reabre y luego recarga la página (dos veces como máximo). Si nada funciona, un mensaje dice
            qué hacer. Y si la app no arranca en absoluto, aparece un auxilio a los 10 segundos: «Relanzar», o «Reparar
            la app», que recarga sus archivos sin tocar nunca tus misiones.
          </li>
          <li>
            <strong>Lugares que se pueden comprar</strong> (6.66): una casilla «Se puede comprar» al crear un lugar (al
            llegar, o preparado de antemano) y en su ficha. El libro lo marca «en venta»; su ficha propone «♛ La Compañía
            lo compra»: pasa a ser suyo (♛) y deja de estar en venta.
          </li>
          <li>
            <strong>Interfaz depurada, completa o a la carta</strong> (6.67): en los Ajustes, «Interfaz». Depurada,
            Questaria muestra lo esencial para empezar: el diario y sus insignias, los dados (con el Oráculo y los
            Datos), la Comunidad, el Bestiario, el Combate, las Reglas, el Libro de lugares y el Atlas. Completa,
            lo muestra todo. A la carta, cada módulo se marca. Nunca se borra nada, y una insignia tocada siempre abre su
            módulo. Una instalación nueva arranca depurada; una app que ya tiene misiones sigue completa.
          </li>
          <li>
            <strong>Los viajes en Questaberge</strong> (6.68): un lugar puede ser un <em>planeta</em>, con su tipo
            (rocoso, oceánico, helado, desértico, volcánico, exuberante, gigante gaseoso con anillos). Hacia un planeta,
            el camino sale «en Questaberge» por sí solo (también se puede elegir). Al partir, 12 segundos: la Comunidad
            sube a bordo y la nave se arranca del suelo. Al llegar (insignia Lugar, «mi destino»): 26 segundos hacia el
            planeta, 9 segundos en la cabina, muy cerca de los diales y de la cristalera, luego 73 segundos de descenso
            de perfil en el paisaje del mundo, y la Comunidad baja. Dos toques en la pantalla, en cualquier momento: en
            tierra. El rugido de los reactores se ajusta en los Ajustes (Viaje); la melodía sigue la de los créditos. En
            la ficha de un planeta, «▶ Ver de nuevo el aterrizaje».
          </li>
          <li>
            <strong>El Garaje</strong> (6.69): una casilla de la portada (un módulo de la interfaz a la carta). Guarda lo que
            va más lejos que el caballo y la barca: la Questaberge, el Zepelín, el Albatros (un bimotor de posguerra) y tus
            propios vehículos, creados paso a paso como una criatura: identidad (nombre, familia, época), perfil del SRD
            (velocidad, tripulación, pasajeros, carga, CA, PG, umbral de daño, coste), motor (motores, combustible,
            autonomía, techo, desde la época del vapor), armamento (tiradas de ataque y daño al tocarlas), vista previa.
            Una foto por ficha. «Crear a partir de este» parte de un vehículo existente.
          </li>
          <li>
            <strong>Viajar</strong> (6.69): con la insignia Camino, primero el vehículo (los medios de antaño, luego el
            Garaje), luego «¿Adónde?»: un lugar conocido u otro, que se decidirá al llegar. En el Garaje, «Viajar con él»
            abre el Camino con el vehículo ya elegido (sin la Beta; con ella, es el viaje de verdad, en 6.111). Una nave espacial propia despega y aterriza como la Questaberge, con
            su nombre.
          </li>
          <li>
            <strong>El avión</strong> (6.70, Beta con la Naturaleza): en una Naturaleza, junto al zepelín amarrado, el
            Albatros espera al final de su pista, cerca del punto A. «Subir a bordo»: se toma el mando ya en vuelo, unos instantes
            después de la pista. ↶ ↷ lo hacen girar (se inclina), ▲ ▼ ajustan su crucero (180, 260 o 320 km/h en el
            indicador; desde la 6.80.2 avanza cinco veces más despacio en el mapa, para tener tiempo de mirar y de jugar
            con las cámaras). «Posarse»: baja en aproximación, en línea recta; sobre una pista (terreno llano, transitable y lo
            bastante largo) toca tierra, frena y se detiene; si no, motor y al aire. La imagen de la aleta se pinta también
            en su deriva.
          </li>
          <li>
            <strong>De viaje</strong> (6.70): con un avión del Garaje, el Camino despega (12 segundos: la Comunidad sube a
            bordo, el avión rueda y se eleva); al llegar (insignia Lugar, «mi destino») baja hacia la pista, toca tierra en
            el humo de los neumáticos, rueda, se detiene y la Comunidad baja. Dos toques en la pantalla: en tierra. Las dos
            cinemáticas (Questaberge y aviones) se ajustan juntas (Viaje).
          </li>
          <li>
            <strong>El zepelín de vapor</strong> (6.71): el zepelín existe en dos versiones. El moderno, y el steampunk
            para los mundos de fantasía: una envoltura de lona y cuero remendada y ceñida de latón, empenajes rojo sangre,
            un casco de navío de madera por barquilla, ojos de buey dorados y dos chimeneas de cobre al rojo. En una
            Naturaleza se elige cuál al subir a bordo; en el Garaje cada uno tiene su ficha, y el Camino propone ambos.
          </li>
          <li>
            <strong>Vídeos más largos</strong> (6.71): ahora se guardan de 1 a 10 segundos de una toma (en vez de 4), más
            margen para el banco de montaje.
          </li>
          <li>
            <strong>Las bandas negras</strong> (6.72): en la entrada «Efectos» de un plano, «Bandas negras» muestra el plano
            en grande, con su vídeo en marcha. Se arrastra un borde con el dedo sobre la imagen (el más cercano a donde se
            toca), o se afina con el cursor, en porcentaje: arriba, abajo, izquierda, derecha, cada una independiente
            (hasta el 40 %). «Las mismas en todos los planos» las copia en todas partes. Se ven en la proyección como en la
            película exportada, y se combinan con los demás efectos.
          </li>
          <li>
            <strong>Las grandes mazmorras</strong> (6.73): un CSV puede tener hasta 24 niveles de 160 × 160 casillas. En
            «Modificar», la herramienta «⇵ Escalera enlazada» une dos casillas, en el mismo nivel o en dos niveles
            lejanos: se toca la salida y luego la llegada; en juego, se sube o se baja directamente. La herramienta
            «☠ Monstruo apostado» pone una criatura (y cuántas) en una casilla: se la combate al entrar, una sola vez; se
            busca primero en el universo de la mazmorra. «Poblar» permite ahora cambiar el universo de los monstruos de
            una mazmorra ya creada o importada. Enlaces y monstruos apostados viajan en el CSV exportado, en líneas
            «# lien» y «# poste».
          </li>
          <li>
            <strong>Tres naves más</strong> (6.74). El <strong>USS Questerprise</strong>: un gran platillo en la proa, y
            nuestros cuatro reactores cuadrados tras él, dos en un bloque arriba, dos al final de sus pilones; arden en azul.
            Viaja de mundo en mundo como la Questaberge (con sus cinemáticas), y se pilota sobre la Naturaleza: en el mástil
            de amarre, «¿Cuál tomar?» lo propone junto a los dos zepelines (hasta 300 km/h). El zepelín steampunk se convierte
            en el <strong>Questafière</strong>, con su anillo-sol de latón sostenido por cuatro brazos, que gira alrededor de
            la envoltura. El <strong>Questanilus</strong>, submarino según el Nautilus de Julio Verne, lleva también su
            anillo: en un Mar, «Al timón» permite elegir entre el galeón y él (parados); en la superficie se gobierna como el
            galeón; «Sumergirse con el Questanilus» lo hunde ante nuestros ojos y nos encontramos en el fondo, tras los
            ventanales del salón; «Salir a la superficie» lo hace subir. Cada uno tiene su cinemática de salida y de llegada
            en los viajes (insignia Ruta), y su botón en el Garaje: «Ver el despegue», «Ver el ascenso», «Ver la inmersión».
          </li>
          <li>
            <strong>El campo de vuelo</strong> (6.75). Al llegar al mástil de amarre o al final de la pista, un panel
            propone la elección (6.80.2): el dirigible (‹ › para cambiar de versión: el Quest of Air, el Questafière,
            el USS Questerprise…) o el avión. «Embarcar»: se toma el mando ya en el aire, lejos del relieve. «Seguir a
            pie» los deja allí. En la Naturaleza, se acabó el grupo visto de espaldas: se está en primera persona, como en una
            mazmorra.
          </li>
          <li>
            <strong>La cámara y la altitud, en vuelo</strong> (6.76). Bajo los mandos, dos botones de doble sentido.
            «‹ 🎥 ›» hace girar la cámara alrededor del aparato, con suavidad: se parte de detrás (tocar el centro vuelve
            ahí), y a cada lado se tiene, por orden, por encima y detrás, de costado, de frente y de lejos, y luego muy
            abajo, alzada hacia él. «− 170 m +» ajusta la altitud de crucero sobre el relieve, por tramos (30 m para los
            dirigibles, 60 m para el avión); hay un suelo (20 m para los dirigibles, 15 m para el avión, sobre el suelo, el agua o los árboles, en 6.111) y un techo. Con
            teclado: Re Pág y Av Pág. Y en el campamento, de vez en cuando, se oye a lo lejos un búho (por el osobúho).
          </li>
          <li>
            <strong>El Quest of the Seas</strong> (6.77). El barco pirata negro: tres palos, velas negras ribeteadas de claro
            y desgarradas abajo por las batallas, un casco de brea con tablazón gris desvaída, dos hileras de cañones
            asomando por las portas, la cofa del vigía, una calavera en la proa con ojos de brasa, faroles rojos a lo largo
            de las bordas, y la bandera negra en el tope y en la popa. En sus foques, los cuatro cuadrados rojos de
            Questaria. En un Mar, «Al timón» lo propone junto al galeón y al Questanilus (parado): se maneja como el galeón,
            sus velas se izan una a una al forzar la marcha, y sigue navegando en tiempo real, aunque no estemos, por un mar
            que nunca termina. Tiene su ficha en el Garaje, y su cinemática de viaje (insignia Ruta): al partir, iza sus
            velas y toma el viento; al llegar, sale de la bruma y aferra el trapo. En el Garaje: «Ver zarpar».
          </li>
          <li>
            <strong>Tres aparatos más</strong> (6.78). El zepelín moderno se llama ahora el <strong>Quest of Air</strong>.
            La <strong>Questagolfière</strong> es un globo aerostático: dieciséis husos rojos y dorados, un cinturón azul
            noche con nuestros cuatro cuadrados rojos cosidos, la barquilla de mimbre y su quemador. Se eleva en vertical y
            va adonde la lleva el viento (25 km/h como mucho), sin prisa. Y dos corsarios del espacio, en homenaje al gran
            mangaka de los piratas de las estrellas, diseñados por nosotros: el <strong>Quest of the Stars</strong> (un
            largo casco con quilla, un castillo de popa con ventanas de ámbar, una aguja, alas ribeteadas de rojo sangre,
            tres toberas naranjas) y el <strong>Quest of Shadows</strong> (un gran crucero negro en cuña, sus torretas, su
            torre de ventanales rojos, nuestras cuatro toberas cuadradas que arden en rojo). En el aeródromo, ‹ › los
            propone todos; se pilotan sobre la Naturaleza (los corsarios van tan rápido como el USS Questerprise). Cada
            uno tiene su ficha en el Garaje y su cinemática de viaje (insignia Ruta).
          </li>
          <li>
            <strong>El generador de planetas</strong> (6.79). Al crear (o editar) un lugar de tipo planeta, la etiqueta
            «✨ A medida» abre su ventana: un globo generado al azar, que se renueva a voluntad («🎲 Otro», «↶ La
            anterior»). Se genera «cualquier mundo» (mares y tierras de todos los colores, hielos, lavas que brillan,
            gigantes con bandas, anillos) o a partir de un aspecto (sus colores cambiados, el mar que sube o baja, más o
            menos nubes). «Quedarse con este planeta» se lo da al lugar: su pequeño globo aparece, y es el que se ve al
            llegar en Questaberge (su paisaje es el del aspecto indicado). Elegir un aspecto normal lo quita.
          </li>
          <li>
            <strong>Los modelos 3D</strong> (6.80). En el Garaje, la ficha de un vehículo muestra su modelo 3D, girando (se
            gira con el dedo). «⬇ Exportar para Blender (.glb)» lo da como archivo glTF, con sus colores: Blender lo abre
            con Archivo → Importar → glTF. En un vehículo propio, «⬆ Importar un modelo 3D» toma un .glb (lo mejor), un
            .gltf con su .bin, o un .obj con su .mtl (seleccionados juntos): pasan los colores de materiales y vértices, no
            las texturas; por encima de 30 000 triángulos se reduce a 30 000; se centra y se ajusta al tamaño de una nave.
            «Girar la proa» y «Enderezar» lo orientan antes de guardarlo. En las cinemáticas espaciales, ocupa el lugar de
            la nave. Para importar sobre un vehículo de origen, primero se crea uno a partir de él.
          </li>
          <li>
            <strong>🪟 Los interiores</strong> (6.81). En vuelo en la Naturaleza (dirigibles, globo, avión, naves) y al timón
            (navíos), «Interior» te lleva a bordo, en primera persona, mientras el vehículo sigue su ruta. Cinco interiores
            steampunk, todo madera, latón y cuero: la góndola de un dirigible (el puesto de pilotaje, la cristalera de proa,
            el salón, el fumadero, la escalera de caracol y la galería de observación), la barquilla de mimbre del globo
            (bajo el quemador y la envoltura), la cabina del avión (el puesto, los asientos y sus ojos de buey, el pasillo),
            la cubierta de un navío (el timón, el castillo de proa, las bordas, el coronamiento, la cámara del capitán) y el
            puente de una nave (el sillón del capitán, el timón, los puestos, el observatorio bajo su cúpula). ‹ › pasan de
            un punto de vista a otro; ◀ ▲ ▼ ▶ (o las flechas del teclado, o el dedo sobre la vista) giran la cabeza. Por las
            ventanas pasa el paisaje real. El catalejo aumenta ×2, ×4 o ×6 (− y + para cambiar). «Salir del interior»
            devuelve a la vista de pilotaje.
          </li>
          <li>
            <strong>⛰ Las plataformas de alta montaña</strong> (6.82). El zepelín y la Questagolfière suben ahora hasta 3 000 m
            de altitud (por encima de 800 m, + y − de la altitud van de 100 en 100 m; suben más deprisa para los grandes
            cambios). Bajo la brújula: la altitud sobre el mar y la clase del momento: Suelo, Montaña baja, media, alta o muy
            alta. «Posarse» lanza un rayo hacia abajo: a menos de 250 m del relieve, se posa en el suelo como antes; más arriba,
            se regenera un macizo bajo nosotros, a nuestra altitud: primero una plataforma llana y transitable, luego cumbres
            (roca y nieve, algunas más altas que nosotros) y valles que se pierden en la bruma de las alturas; cuanto más alto
            se vuela, más grandioso es el paisaje. Allí nos posamos, se puede desembarcar y caminar por el macizo; «Despegar»
            devuelve sobre el país, donde se dejó, a la misma altitud. El diario anota cada plataforma.
          </li>
          <li>
            <strong>🧗 Bivouac</strong> (6.83), en homenaje al juego de Éric Escoffier. Posados en una plataforma de montaña
            (6.82), la ascensión ya está preparada: «Ascensión» la abre. Se elige la cabeza de cordada (lanza los dados, los
            demás la aseguran: +1 por héroe, hasta +2) y el ritmo (tiempo real, o acelerado: un minuto por una hora). Luego:
            una marcha y sus tres caminos (el atajo de los pedregales y su trampa, la senda de las bestias y su encuentro, el
            largo camino tranquilo que descansa); la pendiente, en 2 a 4 etapas; otra marcha; la pared, vertical, en 2 a 5
            etapas; por fin la cumbre, donde una losa oculta la entrada de una mazmorra generada, más dura en las montañas más
            altas. En cada etapa de escalada, la montaña decide: una tirada (Destreza o Atletismo, a elegir) abajo, las dos
            más arriba, con CD que suben; se puede añadir un bonificador o penalizador. Un fallo es un resbalón (1d6 por etapa
            subida, la mitad si la cordada sujeta; fallar por 10 hace bajar una etapa). Durante las escaladas, trampas
            (piedras, hielo), nunca monstruos. Cada etapa lleva tiempo; de noche (de 20 h a 7 h) se monta la tienda y se
            espera el día. Entre tiradas, el cuadro: la montaña vista con tus ojos, viva, donde se gira la cabeza y se saca el
            catalejo. «Volver a la plataforma» deja la ascensión en espera.
          </li>
          <li>
            <strong>🌌 El espacio</strong> (6.84). Volando en una nave (el USS Questerprise, el Quest of the Stars, el Quest
            of Shadows), «Partir al espacio» atraviesa nuestras nubes y ya estamos en órbita: las estrellas, la Vía Láctea,
            nuestra estrella y un sistema de 5 a 9 planetas, siempre el mismo para una misma mazmorra (telúricos, oceánicos,
            helados, desérticos, volcánicos, frondosos, gigantes gaseosos; lunas, anillos, campos de asteroides). Se pilota
            libremente (◀ ▶ viran, ▲ ▼ encabritan o pican, el dedo gira la cámara), la potencia de 0 a 100 % y la duración
            de un viaje de un planeta al siguiente, de 1 a 20 minutos (6.115: de 1 minuto a 8 h), según el ánimo. Un astro se descubre al acercarse:
            se convierte en un lugar de tipo planeta (y el diario lo anota); «Destinos» pone rumbo a un astro ya descubierto.
            Muy cerca, una ventana propone posarse (nunca en un gigante gaseoso): una plataforma sobre un relieve con sus
            colores, como en la montaña (6.82); se puede desembarcar, caminar, intentar la ascensión (6.83); «Despegar»
            devuelve al espacio (6.117: ahora se sobrevuela, y 🌌 devuelve al espacio). Sobre nuestro mundo, «Volver» nos lleva de nuevo sobre el país. El interior y el catalejo
            (6.81) también funcionan en el espacio.
          </li>
          <li>
            <strong>⤢ Pantalla completa</strong> (6.85): las vistas en 3D (a bordo del zepelín, el globo, el avión, una nave,
            al timón, en el espacio, la marcha en la naturaleza y en el mar, los cuadros de Bivouac) tienen abajo a la
            derecha un botón que las abre a pantalla completa, como la franja del viaje. El vehículo sigue su ruta y el dedo
            sigue girando la cámara; ✕ (o Escape) la devuelve a su sitio. Una ventana que se abre (un encuentro, «¿Posarse?»)
            la cierra sola, para que se vea.
          </li>
          <li>
            <strong>♟️ Órbitas</strong> (6.86): un juego de tablero para relajarse de viaje, a bordo del zepelín (botón
            «♟️ Órbitas», vestido de madera y latón). Un tablero redondo de tres órbitas (el corazón, luego dos anillos de doce
            casillas), ocho criaturas al azar, cuatro por bando, cada una con su ataque, su defensa y su movimiento. En tu
            turno, dos acciones obligatorias: moverse todo su movimiento, o atacar a una vecina; el ataque se resuelve con
            dados (muerte, empuje, contraempuje, contramuerte), y cuando solo queda una criatura de cada lado, es hasta la
            muerte. Contra el ordenador, o a dos en el mismo teléfono; las reglas están en el juego. Una regla de Questaria:
            veinte turnos sin una muerte, y la partida queda en tablas.
          </li>
          <li>
            <strong>🌀 Las galaxias y el hiperespacio</strong> (6.87). En el espacio, el botón «🌀 Hiperespacio» muestra ocho
            galaxias, siempre las mismas para una misma mazmorra, ordenadas por distancia: dos cercanas, dos distantes, dos
            lejanas, dos muy, muy lejanas. El salto se vive en tiempo real: 5, 10, 20 o 30 minutos (para volver, la distancia
            de donde se viene); se corre por el túnel de luz, se puede salir y volver, la nave sigue su curso. Y durante el
            viaje, Órbitas te espera, en hologramas. A la llegada, otra galaxia: su cielo, su estrella, su sistema de planetas
            por descubrir y donde posarse; a lo lejos, la nuestra, una pequeña mancha pálida. Los astros descubiertos se
            convierten en lugares, como en casa; para volver a nuestro mundo, un salto hacia «nuestra galaxia».
          </li>
          <li>
            <strong>✶ El cielo real</strong> (6.88), primer paso del módulo «Cielo y Meteógrafo» de Quest and Dragon. En las
            vistas 3D (el zepelín y el avión, el mar al timón, la marcha en la naturaleza, los cuadros de Bivouac), levanta la
            vista: el cielo es el que verías fuera en este instante, a tu latitud. Las estrellas reales (hasta la magnitud 5,
            con sus colores), la luna en su lugar y en su fase, los planetas, la Vía Láctea; los colores del día siguen al sol
            real (atardeceres tempranos en invierno, noche cerrada cuando baja 18° bajo el horizonte). Las nubes, la lluvia y la
            nieve ocultan las estrellas. En la ventana del mapa, «✶ El cielo» abre el mapa del cielo de ahora: el cenit en el
            centro, el horizonte en el borde, las constelaciones de Questaria trazadas en oro (el Carro, la Estrella del Vigía,
            la Corona Rota, el Paladín); toca una para leer su leyenda y su referencia. Una casilla muestra los trazos y nombres
            reales de las 88 constelaciones. En los Ajustes, «El cielo»: el cielo real (activado) y el lugar desde donde se mira
            (París por defecto, o tu posición). De paso: la lluvia y la nieve caen ahora tras las ventanas de los interiores y
            al caminar, y ya no cambian de una vista a otra. Datos del cielo: d3-celestial, © 2015 Olaf Frohn (licencia
            BSD-3-Clause), según Hipparcos y la UAI.
          </li>
          <li>
            <strong>🎈 Los aparatos voladores en el mar</strong> (6.89). En la escala, con la chalupa en la playa, «🎈 Echar a
            volar» abre el aeródromo de la isla: el zepelín (o el globo, una nave) y el avión, como en la naturaleza. Se
            sobrevuela el mar y sus islas, en su lugar real y con su forma real; el paisaje se recentra bajo el aparato según
            se vuela, y el tablero indica la isla más cercana (su distancia en millas y su rumbo). Posarse en una isla es una
            escala, como en barco: el lugar en el cuaderno, tomarla, marcarla en el mapa. En la isla del navío, «⛵ Volver al
            navío» lleva de nuevo al timón.
          </li>
          <li>
            <strong>🏕️ El campamento en 3D</strong> (6.90). Cuando la Compañía duerme en el campamento, la franja del viaje a
            pantalla completa ofrece «🏕️ El campamento en 3D»: el fuego en su círculo de piedras, sus llamas que bailan y sus
            brasas que suben, el caldero en su trípode, tres tiendas en círculo iluminadas por su luz vacilante, troncos para
            sentarse, la leña apilada, el bosque alrededor y el cielo real encima. La cámara gira despacio alrededor del fuego;
            el dedo la hace girar, subir o bajar. El suelo sigue el viaje (nieve, arena, roca, hierba), y el tiempo del
            momento cae sobre el campamento.
          </li>
          <li>
            <strong>🛰️ Las estaciones</strong> (6.91). Cada sistema (el nuestro y los de otras galaxias) tiene su estación de
            atraque, en órbita cerca de un planeta: una gran rueda habitada que gira despacio alrededor de su eje, sus ventanas
            encendidas, sus paneles solares y un largo mástil de atraque balizado con luces. Figura en los «Destinos». Al
            acercarse, una ventana propone atracar: la nave calcula su trayectoria, se acerca sola y atraca en el puerto, al
            final del mástil. Atracados, la estación sirve de campamento; «Soltar amarras» devuelve el mando.
          </li>
          <li>
            <strong>✶ La pestaña Cielo y el Meteógrafo</strong> (6.92), el módulo «Cielo y Meteógrafo» de Quest and Dragon. En el
            Grimorio, la pestaña «✶ Cielo» ocupa el lugar del Questadex (que ahora se abre al pie de la pestaña Gesta). Allí se
            abre el cielo de esta noche y se aprenden las constelaciones de Questaria uniendo con el dedo sus estrellas reales:
            primero con el modelo, luego de memoria, entre las estrellas vecinas; los repasos vuelven a intervalos espaciados
            (1, 3, 7, 14, 30 días). Cinco niveles: Primera mirada (el Carro, la Estrella del Vigía), Las guías (la Corona Rota,
            el Paladín), La luna (su fase esta noche), El reloj del cielo (la altura de la Estrella del Vigía, tu latitud),
            Maestro del cielo. Un héroe de la Compañía es el guía: ventaja en las pruebas de Sabiduría (Supervivencia) para
            orientarse o prever el tiempo, con el cielo despejado. El Meteógrafo se gana con una misión: decláralo ganado y sus
            funciones despiertan nivel tras nivel (el cielo estrellado, la luna y su curso, la previsión a una hora y luego a
            doce horas). Los progresos están en las Estadísticas, página 3.
          </li>
          <li>
            <strong>🎈 La góndola del Questafière</strong> (6.93): el Questafière tiene su propio interior, todo curvas y
            cristal. Cuadernas curvadas y, entre ellas, grandes ventanales que suben por encima de los hombros; arriba, el
            vientre de la envoltura. Delante, una burbuja de cristal como una cabina, con montantes que irradian de un cubo de
            latón: uno se sienta en el mirador y ve pasar el país bajo sus pies. En la popa, un gran ojo de buey. El Quest of
            Air conserva su góndola, y el Questafière, por fuera, no cambia.
          </li>
          <li>
            <strong>🎻 La música del atraque</strong> (6.94): en cuanto empieza el atraque automático en una estación, la fase
            automática transcurre con música clásica de fondo, como en Elite. Por defecto, La Primavera de Vivaldi (1725): el
            ritornello inicial, enunciado y repetido piano como un eco, tocado por una pequeña orquesta calculada en la app
            (violines, violas, violonchelos, clave); el acorde final llega en el muelle. En los Ajustes (Viaje) se puede elegir
            una música propia, un archivo de audio guardado en el dispositivo, que sustituye a La Primavera y se apaga en fundido
            tras la llegada, o desmarcar la música.
          </li>
          <li>
            <strong>🛰️ Una estación por planeta, y Las cuatro estaciones</strong> (6.95): cada planeta tiene ahora su estación
            en órbita, cada una con su nombre; a la vista de un planeta, siempre se puede atracar y quedarse en el muelle tanto
            tiempo como se quiera, pues la estación sirve de campamento. Las estaciones de los planetas descubiertos aparecen en
            los Destinos. La música del atraque sigue al mundo que guarda la estación: el Invierno de Vivaldi cerca de los
            planetas helados, el Verano cerca de los cálidos (desérticos, exuberantes), el Otoño cerca de los volcánicos, la
            Primavera en los demás.
          </li>
          <li>
            <strong>🏜 Desierto</strong> (6.96, Beta): una nueva mazmorra abierta, como la Naturaleza, pero en el desierto.
            Grandes dunas trazadas al azar, de crestas sinuosas (una larga ladera a barlovento, una ladera empinada a sotavento,
            pasillos llanos entre ellas), algunos inselbergs de roca y ni una gota de agua. Se parte a pie de un reg, una
            llanura de grava donde esperan la caravana, el dirigible y el avión, hasta el fuego del punto B. Todos los aparatos
            voladores están disponibles. El desierto tiene su propio clima (árido), una calima del color de la arena y su mapa
            en el Atlas. Dos tamaños: pequeño (65 × 65 casillas, 1,3 km) y mediano (129 × 129 casillas, 2,6 km), en un solo
            nivel.
          </li>
          <li>
            <strong>📐 Los modelos 3D a su tamaño real</strong> (6.97): al importar un modelo 3D, una casilla «Conservar el tamaño
            real del archivo (en metros)». Marcada, la nave conserva el tamaño que tiene en Blender, en vez de ajustarse al de
            un vehículo (75 m); su ficha muestra su longitud, junto a la de la Questaberge (97 m). En las cinemáticas, la cámara
            retrocede lo necesario para mostrarla entera. Desde la 6.112, para un coche o un navío, la casilla viene marcada.
          </li>
          <li>
            <strong>🚪 El interior de tu nave</strong> (6.98): en el Garaje, en la ficha de una nave propia, bajo su modelo 3D, un
            «Interior 3D» que se importa aparte: un segundo archivo (.glb, .gltf u .obj), hecho en Blender en metros, con la
            proa hacia delante. Cada cámara del archivo se convierte en un punto de vista, con su nombre; un material
            transparente hace una ventana por la que se ve el espacio (estrellas, un sol, un planeta, que giran con la cabeza);
            un material emisivo brilla por sí mismo (pantallas, pilotos). «Visitar el interior»: ‹ › de un punto de vista a
            otro, el dedo o las flechas para girar la cabeza, el catalejo, la pantalla completa. Hasta 60 000 triángulos. La
            nave se mima, por fuera y por dentro.
          </li>
          <li>
            <strong>🛸 Tu propia nave, a los mandos</strong> (6.99): en el campo de vuelo, después del USS Questerprise y los
            dos corsarios, ‹ › propone las naves del Garaje que tienen un modelo 3D (familia espacial). Se embarca: despega,
            vuela y aterriza como el USS Questerprise, a su tamaño (la cámara retrocede o se acerca en proporción), y luego
            «Partir al espacio»: se pilota allí, vista por detrás, hasta las estaciones y los planetas. Si tiene un interior
            importado, «Interior» permite subir a bordo, en vuelo y en el espacio; si no, el botón no aparece.
          </li>
          <li>
            <strong>♟️ Orbites en todas partes</strong> (6.99.1): el juego ya no es solo del zepelín. Se puede sacar en todos los
            aparatos (dirigibles, globo, avión), al timón del barco y en el espacio en cualquier momento, no solo durante los
            saltos: de madera y latón, o en hologramas a bordo de las naves.
          </li>
          <li>
            <strong>Reactores que brillan (6.100):</strong> en un modelo 3D importado, los materiales emisivos (ajustados en Blender con una emisión) brillan ahora por sí mismos, y los halos de los reactores nacen sobre ellos, de su color, al despegar, al aterrizar y al acercarse a las estaciones. Sin material emisivo, nada cambia: un halo en el centro de la popa.
          </li>
          <li>
            <strong>Viaje en tiempo real (6.101, Beta):</strong> una opción de los Ajustes, en Viaje. Al partir, en la Ruta, se indica una duración real (horas y minutos): el viaje dura de verdad ese tiempo, en el reloj del dispositivo. La franja muestra entonces el vehículo del Garaje en lugar de la Compañía: el navío sobre el agua, el aparato en el cielo, la nave en el espacio estrellado, con la hora de llegada. A la llegada, se posa y espera. El tiempo de juego sigue sus reglas habituales. Los viajes a pie, a caballo o en carreta conservan la Compañía que camina.
          </li>
          <li>
            <strong>Naves autónomas (6.102):</strong> en el Garaje, una nave espacial propia con su modelo 3D puede marcarse como «autónoma». Entonces vive su propia vida en el espacio: puedes cruzártela cerca de las estaciones, donde navega despacio, siempre en los mismos lugares de un mismo sistema (tres sistemas de cada cuatro), a su tamaño real. Nunca hay combate: un encuentro, para poblar los universos.
          </li>
          <li>
            <strong>La mazmorra Espacio (6.103, Beta):</strong> una nueva tarjeta entre las mazmorras: el espacio infinito. Se elige la nave (las de origen o las propias del Garaje) y se parte atracado en una estación de un primer sistema. Se va de planeta en planeta y se puede aterrizar en su superficie. En el borde del sistema, o cuando se quiera (botón «Salto»), un salto al hiperespacio de 3, 7, 20 o 30 minutos reales lleva a un sistema desconocido de cuatro a siete planetas; el salto continúa aunque se salga de la app. El «Mapa del espacio» guarda los sistemas visitados, unidos por los saltos: al tocar un sistema se ven sus planetas (desconocidos hasta acercarse, marcados tras aterrizar), y se puede volver allí. Atracado, se puede cambiar de nave. Las mazmorras Naturaleza no cambian.
          </li>
          <li>
            <strong>La cámara de cine (6.104):</strong> en el espacio y en vuelo (dirigible, avión, naves), la vista exterior empieza con una cámara cinematográfica contemplativa: un plano general, de lejos, y después planos al azar a 2, 4 o 6 veces la distancia habitual y órbitas cercanas, que giran despacio alrededor del aparato y se funden unos en otros, en bucle. Se detiene al deslizar el dedo por la vista, al elegir un ángulo de cámara o al subir a bordo; el botón «🎬 Cine» la vuelve a poner en marcha.
          </li>
          <li>
            <strong>El duelo espacial (6.105, Beta):</strong> en el espíritu de los librojuegos de combate aéreo, dos cazas cara a cara (la tarjeta «⚔️ Duelo espacial» de la lista de mazmorras). En cada turno, cada piloto elige en secreto una de veintiséis maniobras (lentas, de crucero, rápidas: virajes, deslizamientos, medias vueltas, Immelmann, rizo, toneles…), cada una con su letra. Ambas se ejecutan a la vez en un verdadero espacio 3D: se las ve volar y luego se descubre la nueva posición desde la cabina (alcance, dónde está el otro, cómo se le ve), o desde fuera, detrás del caza. Quien tiene al otro en la mira dispara: 4 de daño a corto alcance, 2 a medio, 1 a largo, más o menos según las maniobras; si los dos disparan, el más preciso dispara primero. Dos perfiles: el caza con escudos (robusto pero sujeto a la inercia) y el interceptor (sin escudos, más ágil, esquiva mejor). Quien se pone en la cola de otro le obliga a anunciar su próxima dirección. Perdidos de vista, cada cual busca el combate o huye. Se juega contra el ordenador (novato o as), dos en un teléfono que se pasa, o cada cual en el suyo: os decís entonces vuestras letras y los dos teléfonos calculan el mismo combate. Cada cual vuela con las naves 3D de su Garaje, o con la Flecha y la Avispa.
          </li>
          <li>
            <strong>El duelo aéreo (6.106, Beta):</strong> el duelo también se juega en el cielo, volviendo a los orígenes de los librojuegos. En el ajuste, elige el escenario: el espacio o el cielo. En el cielo se vuela sobre un mar de nubes con claros sobre el campo, bajo el sol, con balas trazadoras; las reglas, las veintiséis maniobras y las tres formas de jugar son las mismas. Se incluyen dos aviones originales, el Biplano y el Triplano, y cada cual puede volar con los aviones y naves 3D de su Garaje (los suyos primero). Los perfiles se llaman entonces caza robusto (con blindaje) y caza ágil.
          </li>
          <li>
            <strong>Los sonidos de los aviones (6.107):</strong> en el Garaje, un avión tiene ahora su propulsión, que se elige en el primer paso de su ficha: hélice, reacción o supersónico (sin elegir, es la hélice). Le da sus sonidos, creados sin archivo: el ronroneo a golpes de un motor de pistones y el soplo de la hélice; el gran soplo y el silbido de un reactor; el rugido grave y los chasquidos de la poscombustión de un supersónico. En el duelo aéreo se oye el motor propio y el del adversario (según la distancia), que aceleran o frenan con la maniobra, y luego las ráfagas (ametralladoras para la hélice, cañón para la reacción) y los impactos; en el espacio, los láseres. El botón «🔊 Sonido» apaga o devuelve el sonido del duelo. En vuelo, el avión original deja oír su motor, que sigue su velocidad.
          </li>
          <li>
            <strong>Cambiar de aparato en ruta (6.108):</strong> en vuelo, el botón «🔄 Cambiar de aparato» sustituye lo que pilotas por otro del mismo tipo, allí mismo, a la misma altitud: los dirigibles entre sí (el moderno, el Questafière, la Questagolfière), las naves entre sí (con las del Garaje), los aviones entre sí. En el espacio, «🔄 Cambiar de nave» hace lo mismo, en cualquier lugar y ya no solo atracado. Y los aviones del Garaje con modelo 3D por fin vuelan: se eligen en el aeródromo con ‹ ›, junto al avión original, o en ruta; vuelan como él, a su tamaño, con su interior importado y el sonido de su propulsión. En el mar, ya se cambia de navío parado, al timón.
          </li>
          <li>
            <strong>Todos los vehículos del Garaje se pilotan (6.109):</strong> un vehículo añadido al Garaje con su modelo 3D se pilota ya, sea cual sea su familia. Los <strong>dirigibles</strong> se toman en el aeródromo con ‹ › (antes que las naves) y vuelan como el dirigible. Los <strong>navíos</strong> se toman al timón, parados, en la lista de navíos: navegan como el galeón, sin velas ni pabellón, con su interior importado. Los <strong>vehículos terrestres</strong> se conducen por la Naturaleza: a pie, «🚙 Tomar el volante», luego ↶ ↷ (con el dedo apoyado) para girar y ▲ ▼ para el ritmo (marcha atrás, parado, 15, 40, 80 km/h); el vehículo sigue el relieve, el agua y la roca lo detienen, y se oye su motor; «Cambiar de vehículo» toma otro allí mismo, «Bajar» te deja a pie donde aparcaste. Con los aviones y las naves (6.108), ya no queda ninguna familia en el Garaje.
          </li>
          <li>
            <strong>Dentro al volante, y árboles de verdad (6.110):</strong> al volante de un vehículo del Garaje que tiene su interior importado, «🚪 Interior» te sienta dentro mientras rueda: se mira alrededor con el dedo, la carretera pasa por las ventanillas; «Salir del interior» vuelve a la vista de fuera. En la Naturaleza, los bosques cambian: de lejos siguen siendo conos ligeros, pero los árboles cercanos toman su verdadera forma, en tres especies (cuatro desde la 6.116, con el abeto nevado de las alturas) (abetos en las alturas, frondosos más abajo, y aquí y allá un arce dorado), cada uno girado y teñido a su manera. Estos árboles vienen del pack «Low-poly foliage» de EugeneKiver, cedido al dominio público (CC0).
          </li>
          <li>
            <strong>El viaje de verdad (6.111, Beta):</strong> en el Garaje, la ficha de un vehículo ofrece ahora «🧭 Viajar»: se elige adónde ir (la campiña, las montañas, el desierto; el mar para un navío; el espacio para una nave) y por cuánto tiempo, en tiempo real (30 min, 1 h, 2 h, 4 h, 8 h o sin límite), y luego «Partir». Se está a bordo enseguida, sin mazmorra que crear: el avión al final de su pista, el dirigible amarrado, el vehículo al volante; en la montaña, se sale en vuelo. El mundo ya no se acaba: justo antes del borde de un país (más de 5 km de lado), se abre otro del mismo terreno y se sigue en él con el mismo impulso, al mismo ritmo y a la misma altura; en coche, detenido por una costa cerca del borde, también se pasa al siguiente. Bajo la vista, el tiempo de viaje, el número del país y lo que queda; «🏁 Terminar el viaje» cuando se quiera. Al final de la duración, un aviso: seguir otro tanto o terminar; el Diario anota la salida y el final. «Salir» lleva de vuelta al Garaje, desde donde se reanuda el viaje donde se dejó. Y por fin se vuela a ras: hasta 15 m en avión (20 m en dirigible), sobre el suelo, el agua o las copas de los árboles, en toda la Naturaleza. Sin la Beta, «Viajar con él» sigue abriendo la insignia Camino.
          </li>
          <li>
            <strong>Coches y navíos con buena planta, y velas que izar (6.112):</strong> los modelos 3D importados conservan su sombreado suave cuando el archivo lo da (las carrocerías y los cascos ya no salen facetados), y las aristas vivas siguen vivas. Al timón de un navío importado, la cámara retrocede y sube según su tamaño: ya no se queda pegada a su popa (era lo que hacía creer que el casco estaba lleno de agujeros). Sus velas, si el archivo las tiene, se izan con el ritmo, como las del galeón: ▲ las sube, orden por orden (las velas bajas y el foque, luego las gavias), ▼ las baja, y las velas aferradas en sus vergas desaparecen al desplegarlas. En Blender, basta con nombrar los objetos «Voile.1…», «Voile.2…» (desplegadas) y «Ferlee.1…» (aferradas), siendo la cifra el ritmo al que se izan; en el Garaje, la vista previa muestra el navío fondeado. Al volante, la cámara sigue el vehículo más de cerca y más baja, a su escala, y el vehículo se encuentra desde la salida (a veces aún no estaba cargado y la cámara quedaba dentro); ya no se circula por aguas poco profundas, y el vehículo siempre espera en tierra firme.
          </li>
          <li>
            <strong>Una interfaz de vuelo más clara (6.113):</strong> en vuelo, la cámara ya no muestra el nombre de su ángulo: «‹ 🎥 ›», las dos flechas giran alrededor del aparato, el icono la devuelve detrás; el botón del cine ya solo es 🎬. Las opciones de abajo solo conservan sus iconos (🪟 el interior, 🔄 cambiar de aparato, 🗺️ el mapa, ♟️ Órbitas, 🎨 el alerón): hablan por sí solas. Y un nuevo botón 🔍 acerca la cámara a la mitad en la vista exterior, con suavidad, para disfrutar de los aparatos sin pasar a pantalla completa; al tocarlo de nuevo, se aleja. Desde la 6.113.1, lo mismo ocurre en el espacio (la cámara «‹ 🎥 ›», 🎬 y 🔍 bajo los motores, las opciones solo con iconos, una vez soltadas las amarras), y las opciones en coche y al timón también conservan solo sus iconos.
          </li>
          <li>
            <strong>El viaje sigue sin ti (6.114, Beta):</strong> un viaje de verdad se vive ahora en tiempo real, incluso cuando no estás delante de Questaria. Con la app cerrada, otra pantalla abierta o el iPhone bloqueado (se ahorra batería), el vehículo sigue su camino: el avión, el dirigible y el coche todo recto a su ritmo, de país en país (el coche encuentra un sitio por donde circular); el barco con el viento; la nave con sus motores, hacia el astro o la estación fijados en el piloto automático (🧭 Destinos, que también se guarda), donde se detiene (en órbita alrededor del astro, desde la 6.115), lista para posarse o atracar, descubriendo los astros que cruza. Al volver («Reanudar el viaje» en el Garaje, o al desbloquear el iPhone), todo está al día: la posición, el tiempo de viaje, el número del país, y un mensaje dice cuánto tiempo estuviste fuera. Con una duración elegida, el vehículo no va más allá: espera al final, con el aviso. Atracado o parado, se queda donde está. Por ejemplo: un planeta a 18 minutos, un recado de 15 minutos; vuelves y te quedan 3 minutos para llegar y posarte.
          </li>
          <li>
            <strong>En órbita, y el tiempo de viaje hasta 8 h (6.115):</strong> en el espacio, el piloto automático (🧭 Destinos) ya no se detiene a ras del astro elegido: al llegar, la nave entra en órbita a su alrededor y lo rodea mientras te espera, con la propuesta de posarte. Se queda ahí mientras el astro esté elegido y los motores abiertos; una flecha, otro destino o los motores a cero la sacan. Si estabas fuera, la encuentras en órbita, en el punto de sus vueltas donde esté, y el mensaje lo dice. Y el ajuste ⏱ (el tiempo de un planeta a su vecino) va ahora de 1 a 30 minutos, minuto a minuto, y luego de 1 h a 8 h, hora a hora: en tiempo real, incluso con la app cerrada, se alarga o se acorta el viaje a gusto.
          </li>
          <li>
            <strong>Abetos nevados en las alturas (6.116):</strong> en la Naturaleza, los bosques suben ahora más alto, hasta justo debajo de las nieves perpetuas, y en lo más alto crecen abetos nevados: estrechos, en pisos caídos, la nieve sobre las ramas y las agujas casi negras debajo. De lejos parecen escarchados; de cerca toman su forma. Se ven sobre todo en la montaña, de viaje o en vuelo. Están rehechos a partir de los abetos nevados de «Mountain Valley with Clouds» de BMF (Blend Swap n.º 60293), cedido al dominio público (CC0).
          </li>
          <li>
            <strong>Explorar planetas, rodar por carreteras (6.117, Beta):</strong> en un planeta donde te has posado, ahora puedes volver a subir a tu nave (en el campo de vuelo, junto a ella, tras haber salido a pie) y despegar para sobrevolarlo, como en la Naturaleza: vas adonde quieras y, justo antes del borde, se abre la región vecina (siempre la misma para el mismo lugar), sin fin. Te posas donde quieras; 🌌 «Partir al espacio» te devuelve a la órbita. Y en un viaje de verdad en coche o en camión, ruedas por una carretera que cruza cada país y continúa en el siguiente, sin fin: la autopista en el campo (dos carriles por sentido, la mediana, los guardarraíles, hasta 130 km/h), la carretera de puerto en la montaña (estrecha, en curvas, con sus hitos blancos, 90 km/h) y la larga carretera recta en el desierto. El vehículo sigue la carretera solo (solo ajustas la velocidad, y funciona también desde la cabina, o con la app cerrada); 🛣️ o las flechas para tomar el volante, 🛣️ de nuevo, cerca de la carretera, para que vuelva a seguirla.
          </li>
          <li>
            <strong>El tiempo local (6.118, Ajustes → Tiempo).</strong> A elegir: el tiempo de tu misión, o el que hace de verdad donde estás (el lugar del cielo, en Ajustes). En local, Questaria lo consulta cada 5 minutos mientras la app está abierta, y cada vez que vuelves. Se muestra en los banners (📍) y hace el cielo de los viajes en coche y en camión: nubes, bruma, lluvia o nieve en el parabrisas. Sin red, se queda el último dato.
          </li>
          <li>
            <strong>Los faros (6.119, en coche y en camión).</strong> El botón 💡 enciende y apaga los faros. Iluminan la carretera por delante a lo largo de unos cien metros, y mucho mejor de noche. Si tu modelo 3D tiene partes luminosas (faros, pilotos traseros), se encienden y se apagan con este botón.
          </li>
          <li>
            <strong>El hiperespacio, desde detrás de tu nave (6.120).</strong> Durante el salto, ves tu nave surcar el túnel de luz, desde detrás y un poco desde arriba; el dedo aún puede girar a su alrededor. El botón 🪟 sigue ahí: en el puente, ves el hiperespacio por los ventanales.
          </li>
          <li>
            <strong>La mazmorra Montaña (6.121, Beta).</strong> Un nuevo mapa entre las mazmorras: una sola gran montaña, de una pieza, desde las llanuras hasta las crestas y la cumbre. Se elige la duración de la subida (1, 3, 6 o 10 horas de marcha real; un 20 % más lenta en el último tercio) y el modo: Encantadora (nada más que belleza, ni cansancio ni peligro) o Aventura (el cansancio, y peligros en los que elegir la vía prudente o la audaz). Se camina en primera persona: ▲ ▼ y ↶ ↷ manteniendo el dedo, y el dedo sobre la vista para mirar alrededor; 🥾 sigue el sendero por sí solo (hacia la cumbre, o hacia el valle si te has dado la vuelta). Se atraviesan la llanura, el bosque, los pastos alpinos, los pedregales, las nieves y la cresta; pasan los animales de la montaña. ⛺ monta la tienda donde se quiera (en Aventura se recuperan fuerzas en ella, incluso con la app cerrada); 🔦 enciende el frontal. La montaña tiene su propio tiempo, que cambia cada media hora, a mejor o a peor, y que la altitud transforma: el frío, el viento, la lluvia que se vuelve nieve, las nubes que se atraviesan y el mar de nubes cuando se las domina. En la cumbre: el panorama, un hito y la ascensión en el diario, y la entrada de una mazmorra.
          </li>
          <li>
            <strong>El mapa del espacio en dos niveles (6.122).</strong> El botón 🗺 abre el mapa de los sistemas; tocado una segunda vez, muestra el sistema visto desde arriba: la estrella en el centro, las órbitas, cada planeta en su sitio (con sus anillos, sus lunas y sus estaciones), un «?» para los que aún no se han descubierto, y nosotros. Tocar un planeta del sistema en el que estamos pone rumbo hacia él (incluso uno desconocido). Un tercer toque cierra el mapa. Y los planetas claros (desiertos, banquisas) ya no se vuelven un disco blanco sin relieve cuando el sol los ilumina de lleno.
          </li>
          <li>
            <strong>El duelo naval (6.123, Beta).</strong> En los duelos, un tercer escenario: 🌊 el mar. El mismo juego que el duelo aéreo (veintiséis maniobras secretas, jugadas a la vez, contra el ordenador, dos en un teléfono o cada uno en el suyo), pero con navíos: el galeón, el Questacorsaire, o los tuyos del Garaje. Un navío de línea (pesado, dos puentes de cañones, refuerzos de roble que los carpinteros rehacen) o una fragata (ágil, esquiva). Se dispara por los costados: la batería de babor o de estribor abre fuego cuando el otro pasa por el través, y luego recarga un turno (🟢 cargada, ⏳ recargando). El viento rola de turno en turno: a un largo se vuela; proa al viento se arrastra. Barrer al otro en enfilada (por proa o por popa) añade dos daños. Tres vistas: detrás de tu navío, en cubierta y el mapa desde el cielo (ángulos de tiro, alcances, viento). Retumba el cañoneo, deriva el humo, las balas perdidas levantan columnas de agua.
          </li>
          <li>
            <strong>Nuestro cielo, en todo el exterior (6.124).</strong> El cielo real de los Ajustes (el sol en su sitio, de noche nuestras estrellas, nuestras constelaciones, la luna y su fase) está ahora también en el duelo naval (a la hora actual: un combate nocturno se libra bajo las estrellas), en las travesías del Questacorsaire y del Questanilus (a la hora de su escena) y en el duelo espacial (nuestras estrellas, toda la esfera, en lugar de estrellas inventadas). Ya estaba al timón, al volante, en vuelo, en la Naturaleza y en la Montaña.
          </li>
          <li>
            <strong>La Montaña: la hora de salida y el mapa (6.125).</strong> Al crearla, ahora eliges la hora de salida (tiempo real, o las 6:00, 9:00, 12:00, 15:00, 18:00, 22:00); en marcha, el botón 🕐 la cambia en cualquier momento. Con la hora fijada, la montaña tiene su propio reloj: arranca ahí y avanza mientras estás en ella (el cielo real, la noche y el farol de la tienda la siguen). Y el botón 🗺 abre el mapa de la montaña, como un atlas antiguo: tintas de altitud, relieve sombreado, curvas de nivel acotadas, bosques, la nieve de la estación, el sendero en trazos rojos, los hitos, la salida, la cumbre, la tienda, y tú con la flecha de tu mirada. Dos escalas: toda la montaña o los alrededores. La cumbre está arriba del mapa. Y el pequeño «pitido» de la niebla (una gota que volvía sin parar) es ahora un «ploc» suave y poco frecuente.
          </li>
          <li>
            <strong>Las áreas de descanso y el descanso largo al volante (6.126, Beta).</strong> En las carreteras del viaje real, cada país tiene ahora su parada, anunciada 500 m antes por una señal azul «P»: en la autopista, un área de descanso (aparcamiento y sus plazas, mesas de pícnic, aseos, farolas encendidas de noche); en los puertos, un mirador en el punto más alto del trayecto, del lado de la vista (muro de piedra, bancos, mesa de orientación); en el desierto, un refugio (un techo, un depósito de agua, un banco). Cuando está al alcance, el botón «Parar» nos aparca allí; 🛣️ nos devuelve a la carretera. Y en cualquier parte, parados (en un área o al borde de la carretera), el botón 🛏️ inicia un descanso largo: ocho horas reales, motor apagado, sin poder seguir (puedes cerrar Questaria e ir a dormir tú también). Al final, la compañía de la misión hace un verdadero descanso largo (puntos de golpe, espacios, recursos) y el diario lo anota; interrumpirlo no aporta nada.
          </li>
          <li>
            <strong>Una sola galaxia para todos los viajes por el espacio (6.127).</strong> El mapa estelar se conserva ahora de un viaje a otro: el primer viaje espacial genera la galaxia, y todos los siguientes, con cualquier nave, parten hacia la misma. Los sistemas visitados permanecen en el mapa, los astros descubiertos siguen descubiertos (sin lugares duplicados en el Cuaderno), y aquellos donde te has posado siguen marcados. Terminar un viaje ya no borra nada de la galaxia. Forma parte de la copia de seguridad.
          </li>
          <li>
            <strong>El salto galáctico (6.128).</strong> El botón 🌀 Salto ofrece ahora dos saltos: el salto estelar (otro sistema, en esta galaxia) o el salto galáctico (de 45 min a 6 h de hiperespacio). El gran salto va hacia una galaxia desconocida: mapa en blanco, todo por descubrir. También se puede volver a una galaxia ya recorrida, que ha conservado su mapa y sus descubrimientos. Cada galaxia tiene su nombre, que aparece en el mapa 🗺, y el próximo viaje parte en aquella donde estabas. Todas las galaxias forman parte de la copia de seguridad.
          </li>
          <li>
            <strong>La poscombustión y los aerofrenos en el duelo (6.129).</strong> En el cielo, los aviones a reacción tienen ahora sus propias maniobras, además de las veintiséis de siempre (los aviones de hélice, de la Gran Guerra o de la Segunda, no cambian): una fila «Poscombustión 🔥» de cinco maniobras (1 a 5): poscombustión en línea recta, trepada, viraje a la izquierda o a la derecha, picado. Vas más rápido y más lejos (190 m por turno en lugar de 140), eres más difícil de alcanzar (un punto más de esquiva), pero disparas con menos precisión (un punto menos). El queroseno está contado (seis turnos por duelo, indicados en la fila), dos turnos seguidos como máximo, y justo después de una poscombustión, nada de maniobras lentas. Y se nota: una larga llama que tiembla detrás del reactor, y el motor que ruge. En la misma fila, la maniobra 6: ¡los aerofrenos! El frenazo brusco (dos veces por duelo): casi te detienes, el que te pisaba los talones pasa por debajo, delante de ti… y acabas en su cola. Sorprende (un punto más de esquiva), ignora la inercia, incluso justo después de una poscombustión, pero se pierde toda la velocidad: en el turno siguiente, ni rápidas ni poscombustión.
          </li>
          <li>
            <strong>El salto en paracaídas, y la cámara del duelo (6.130).</strong> En el duelo, la vista exterior se coloca ahora de lado, algo por encima, y retrocede lo necesario: los dos aparatos caben siempre en la imagen, incluso lejos; conserva su lado y se desliza suavemente. Y una nueva entrada (Beta), junto al duelo: 🪂 Salto en paracaídas. Un salto de descenso puro, sin acrobacias, para tomarse su tiempo. Eliges la tierra (campo, montañas, desierto), la altura (900, 1.800 o 3.200 m) y el avión (el de Questaria o uno de los tuyos del Garaje). Estás en la puerta abierta, el motor ruge; saltas, y el avión sigue su rumbo solo, como si nada: lo ves alejarse, lo oyes apagarse. Tres segundos de caída libre en el viento, el gran chasquido de la vela al abrirse, y empieza el largo descenso, casi silencioso: el viento, nada más. Mantienes un lado para girar (la vela se hunde un poco en el giro), los frenos para frenar; deslizas el dedo por la vista para mirar alrededor, hacia abajo, hacia la vela. El viento te lleva. Cerca del suelo, frenos a fondo para la recogida: aterrizas como una pluma… o algo más fuerte (en el agua o en los árboles, también). En el suelo: la duración del salto, el recorrido bajo la vela y «Terminar el salto».
          </li>
          <li>
            <strong>La escuela de pilotaje del duelo (6.131).</strong> En los ajustes del duelo, un botón nuevo: 🎓 Aprender las maniobras. Tu aparato, solo (el del jugador 1, con su perfil), siempre a la vista. Eliges una maniobra: la hace, se detiene un momento y vuelve a empezar sola, tantas veces como haga falta para entenderla bien. Su trayectoria se dibuja en el cielo: toda la figura pálida, el tramo ya hecho más vivo. Tres puntos de vista: toda la figura (de lado, algo por encima), detrás de él (para sentirla, el cielo se inclina con él) y vista cenital. Puedes empezar de nuevo, pasar a cámara lenta o congelar la imagen. Al lado, su ficha: para qué sirve en duelo, adónde lleva (rumbo, altitud, distancia, desplazamiento, derecho o boca abajo) y las reglas del duelo que la afectan. En el cielo, los aviones a reacción también tienen la poscombustión y los aerofrenos.
          </li>
          <li>
            <strong>Las sesiones prácticas de la escuela de pilotaje (6.132).</strong> La escuela tiene ahora dos pestañas: las maniobras y 🎯 Sesiones prácticas, el arte del combate aéreo. Te colocan frente a un adversario en ocho situaciones de escuela: en su cola, huye, está a tus seis, te pisa los talones, cara a cara, te cruza por la derecha, en tu flanco izquierdo, pasa por encima (y una situación al azar, tantas veces como quieras). Ves dónde está, qué ves de él, quién puede disparar; eliges tu maniobra entre las permitidas. Responde como un buen piloto y ves volar los dos aparatos (tu estela en azul, la suya en rojo). Después, la corrección: excelente, bien o a revisar; lo que da tu maniobra (dónde acaba, quién está en la cola de quién, quién dispara y cuánto), contra cuántas de sus respuestas posibles podrías disparar tú y él; la mejor maniobra, explicada igual, que puedes ver volar; y el principio que recordar. Puedes reintentar o pasar a la siguiente; tus resultados aparecen en los números de las situaciones.
          </li>
          <li>
            <strong>El tiempo en los battlemaps (6.133).</strong> En la barra de un battlemap, un botón nuevo ☁︎: el tiempo del mapa. Ninguno, lluvia, tormenta (lluvia intensa y relámpagos), nieve, ventisca, tormenta de arena, niebla, ceniza (con sus brasas), hojas al viento, ola de calor. Es un velo animado sobre todo el mapa, a su tamaño exacto: hace zoom y se mueve con él, y las fichas quedan por encima, bien legibles. El tiempo se guarda con el mapa y también se ve cuando el battlemap acompaña un combate.
          </li>
          <li>
            <strong>La repetición del duelo (6.134).</strong> Como en Gran Turismo: al final de un duelo, 🎬 Repetición. Todos los turnos seguidos, las dos maniobras y luego los disparos, hasta el derribo que cae en barrena entre el humo. Un realizador elige los planos y corta en el momento justo: detrás de uno u otro, de lado, un plano fijo al borde de la ruta que sigue al avión que pasa, la cabina, cenital; y en los disparos, por encima del hombro del tirador. También puedes imponer tu cámara (detrás de uno u otro, de lado, cabina, cenital), y el zoom ×3 está siempre disponible, centrado en el aparato seguido. La reproducción: pausa, turno anterior o siguiente, velocidad ×0,5, ×1 o ×2, y una barra para ir donde quieras. Si el combate ha sido bonito, 🎞️ Grabar la repetición: se reproduce desde el principio y se graba en vídeo (1280 píxeles de ancho, con una franja Questaria y el número de turno; se conservan la cámara y el zoom que elijas durante la grabación; el sonido no se graba), y luego 📤 Compartir o guardar. El último duelo se guarda: en los ajustes del duelo, 🎬 Ver el último duelo.
          </li>
          <li>
            <strong>🌊 Mar</strong> (Beta): caminar por el fondo del mar, pequeño (65 × 65 casillas, 650 m) o
            mediano (129 × 129, 1,3 km), al azar cada vez: dunas de arena rizadas por el oleaje, arrecifes de roca
            y coral, praderas de algas que ondulan. Todo se calcula: la superficie vista desde abajo que ondula,
            los rayos de luz que se balancean, las cáusticas que bailan sobre la arena, el plancton y las burbujas
            en paralaje, y el agua que se traga los colores a lo lejos (cuanto más se baja, más oscura). Se camina
            como en la Naturaleza, por donde se quiera; solo el borde detiene. Arriba, la profundidad; «Mapa»
            muestra el fondo. «Volver a subir» devuelve a la superficie (queda anotado en el Diario). Sin
            monstruos por ahora.
          </li>
          <li>
            <strong>⛵ Al timón</strong> (Beta, 6.59): «Hacerse a la mar» abre ahora el mar infinito, al timón de
            un galeón filibustero dibujado en 3D, visto desde popa, sobre un mar calculado (oleaje, reflejos del
            cielo, espuma, estela). ↶ y ↷ (mantenidos) gobiernan; ▲ larga más vela (velas bajas 2,5 nudos,
            gavias 5, todo el trapo 8: se ven subir las velas); ▼ carga vela, y a cero se echa el ancla (⚓, se
            la ve bajar). Las flechas del teclado también funcionan. Deslizar sobre la vista hace girar la
            cámara alrededor del barco; vuelve sola a la estela. La brújula es en 3D, inclinada hacia delante.
            El mar mide 160 km de lado y se repite sin fin; hay cuatro niveles de mar, unidos por remolinos
            (dejarse atrapar lleva al nivel siguiente). Las islas están lejos: se las ve asomar sobre el
            horizonte (la Tierra es redonda) y crecer al acercarse; se fondea frente a la playa, y «Atracar»
            anota la escala en el Diario. El tiempo es real: el barco sigue navegando con la aplicación cerrada
            (hasta 30 días); «×10» y «×60» lo aceleran. Otros galeones navegan bajo sus pabellones (Inglaterra,
            Francia, España, Provincias Unidas, Portugal, piratas, filibusteros); al alcance de la voz,
            «Llamar» les pide que nos sigan: entonces nos siguen hasta en los remolinos («Dejarlo marchar» los
            libera). El pabellón de nuestro barco se elige. Fondeado, «Sumergirse» lleva al fondo; «Volver a
            subir» devuelve a bordo. Requiere WebGL.
          </li>
          <li>
            <strong>🏝️ Islas y carta náutica</strong> (Beta, 6.60): al crear el mar se eligen de 1 a 4 niveles.
            Cerca de una isla, el barco fondea; «Arriar la chalupa» la manda a remo hasta la orilla (se la ve
            alejarse). La escala dice el tamaño de la isla (pequeña, mediana, grande) y su dueño: una isla de cada
            tres pertenece ya a una nación o a los piratas (su pabellón ondea en la playa); una isla sin dueño
            propone adueñarse de ella (♛ la Compañía). La isla entra en el cuaderno de lugares, con el nuevo tipo
            «isla» (que también se puede elegir al llegar a un lugar, con su tamaño). «Marcar en la carta» la
            fija en su sitio exacto en la carta del mar: una verdadera carta de piloto dibujada por la aplicación
            (pergamino, rosas de los vientos, rumbos, marco graduado, cartela), a escala (160 km por nivel, los
            niveles en cuadro). Está en el Atlas, y a pantalla completa al timón («Carta náutica», un nivel cada
            vez, zoom ×1, ×2, ×4). Las islas ya avistadas quedan dibujadas. En el Atlas, «Fijar mi barco» lo
            muestra avanzando en tiempo real, con su ruta, la hora de llegada a la isla marcada ante la proa y
            los barcos cruzados. El tiempo del día vale también en el mar: nubes, lluvia, niebla, viento y
            tormenta ahondan el oleaje y velan el horizonte. La cámara sigue los giros y luego vuelve detrás del
            barco.
          </li>
          <li>
            <strong>La ciudad</strong> (Beta): una mazmorra urbana, siempre en un solo
            plano, pequeña (21), mediana (31) o grande (41), al azar, dibujada o
            en CSV (15 acera, 16 calzada, 17 paso de peatones, 18 edificio,
            19 puerta, 20 seto bajo, 21 parada de autobús, 22 taxi). Solo se
            camina por la acera; la calzada se ve, pero solo se cruza por un
            paso de peatones. Árboles, setos bajos y fachadas bordean la calle.
            Frente a una puerta, «⌂ Entrar»: cada edificio tiene su nombre y lo
            que se hace allí (en el editor, toca la puerta): mirar fotos (el
            Ensueño), una película (la mesa de montaje), esperar una insignia
            Encuentro o una insignia Lugar. Después, «↩ Volver a la ciudad» en
            la Gesta te devuelve a la puerta. En una parada de autobús o de
            taxis, se parte hacia otra mazmorra: se paga con la bolsa (taxi
            5 pp, autobús 5 pc) y el tiempo de la gesta avanza (taxi 1 h 30,
            autobús 4 h 30); precios y duraciones se ajustan en el editor. Los
            encuentros al caminar se ajustan como en otras partes. Y en la
            ruta, también se viaja en tren, en coche o en avión.
          </li>
          <li>
            <strong>Los juegos de muros</strong>: tus propios muros, para
            dibujar («Juegos de muros», arriba de la lista de mazmorras). Un
            juego reúne el muro, el suelo, el techo, el seto de fuera, el
            pasadizo secreto y un muro libre al que pones nombre (estatua,
            tapiz, reja…). Se dibuja en trazos sobre una cuadrícula de
            12 × 12: toca un punto y luego otro, o desliza de uno a otro; trazo
            vivo o trazo oscuro, goma, deshacer. La Mazmorra pone cada dibujo
            en perspectiva, de frente a todas las distancias y en los lados,
            en verde o en naranja según el color elegido. Para los muros,
            también puedes volver a dibujar tú el lado izquierdo o el derecho
            (el dibujo de frente queda punteado como guía, y un lado puede
            partir del otro en espejo). El marco del alambre queda alrededor
            del dibujo, o desaparece si lo prefieres. Una vista previa muestra
            el juego en un pasillo mientras dibujas. El juego por defecto se
            elige en los Ajustes o en la lista de juegos; cada mazmorra puede
            tomar otro (en el editor, o al sacarla al azar). En el plano, la
            casilla «Muro libre» coloca tu muro libre (sin dibujo, lleva un
            rombo). Un juego se exporta y se importa en archivo, y una mazmorra
            exportada en CSV se lleva su juego consigo.
          </li>
          <li>
            <strong>Los monstruos</strong> aparecen sobre la marcha, cada vez
            más probables a cada paso (ajuste: nunca, raros, normales,
            frecuentes). Salen de los subterráneos del SRD (del bosque, bajo el
            cielo abierto) o del mundo elegido,
            a la medida de tu Comunidad. <strong>Poblar</strong> (en la lista o
            en el editor) los elige de VD… a VD…: solo salen las criaturas de
            ese intervalo. Si el intervalo supera a la Comunidad, solo aparece
            una a la vez, y el encuentro es alto. Una mazmorra ya poblada lo
            dice, y la app pregunta antes de sustituir su población. «Combatir»
            los envía a la pestaña Combate del Grimorio; vuelve a la pestaña
            Gesta para seguir caminando. Una criatura que tiene su retrato lo
            muestra al fondo del pasillo. Siempre se puede{" "}
            <strong>Huir</strong>: el combate se propone, nunca se impone. El
            ajuste «Huidas permitidas» puede limitarlo a 1, 3 o 5 veces por
            descenso.
          </li>
          <li>
            <strong>Los cofres</strong>: tres hallazgos, te quedas con uno, que
            se une al inventario. <strong>Las trampas</strong>: una tirada de
            salvación y un daño que tirar, a la medida del héroe.{" "}
            <strong>Las escaleras</strong>: el piso siguiente, más grande y más
            retorcido (en una mazmorra dibujada, el nivel de abajo).
          </li>
          <li>
            <strong>La Comunidad explora</strong>: los héroes de la gesta, con
            sus fichas, su equipo y sus PG, mostrados bajo el título. Toca un
            héroe para ponerlo en cabeza (★): es a él a quien apuntan las
            trampas. La mazmorra se juega con las reglas 5E (SRD 5.2.1).
          </li>
          <li>
            <strong>La luz</strong>: sin antorcha ni linterna (en la mochila o
            en un héroe), y sin nadie que vea en la oscuridad (enano, elfo,
            gnomo, orco, tiflin, dracónido), solo ves una casilla por delante.
          </li>
          <li>
            La <strong>Percepción pasiva</strong> de la Comunidad (la mejor)
            vigila a cada paso: detecta una trampa delante, o nota una
            corriente de aire en un muro, contra la CD de los secretos (12 en el
            primer piso, y luego más).
          </li>
          <li>
            <strong>Una trampa detectada</strong> se puede desactivar (Destreza;
            el Pícaro con herramientas de ladrón suma su competencia; sin
            herramientas, Desventaja; fallada por 5 o más, salta) o se puede
            saltar (Destreza (Acrobacias) CD 10).{" "}
            <strong>Una trampa que salta</strong> apunta al héroe en cabeza: su
            tirada de salvación y luego el daño, la mitad si la supera,
            descontado de sus PG.
          </li>
          <li>
            <strong>El botón Acción</strong>, como en las aventuras de antaño:
            elige un verbo (Examinar, Registrar, Escuchar, Empujar, Tirar de,
            Abrir, Usar, Subir, Bajar) y luego un objeto (la pared de enfrente,
            el suelo, el techo, la escala de mano o un objeto de la mochila).
            La frase se escribe en verde: «&gt; EMPUJAR LA PARED DE ENFRENTE».
            Con teclado: Intro. Cada verbo tiene su habilidad, como la pediría
            un DJ: Examinar, Investigación; Registrar y Escuchar, Percepción;
            Empujar, Tirar de, Subir, Bajar, Atletismo; Abrir, Destreza; Usar,
            Arcanos. Se propone el héroe con el mejor bonificador (★), pero
            puedes nombrar a otro o probar otra habilidad. La palanca da
            Ventaja para empujar o tirar, la cuerda para trepar o saltar.
            Registrar el suelo detecta las trampas de delante; escuchar dice si
            algo acecha, y de dónde viene el aire de las escaleras.
          </li>
          <li>
            <strong>Los pasadizos secretos</strong> parecen muros. Examina o
            registra la pared de enfrente (Sabiduría, Percepción), o empújala
            (Fuerza, Atletismo): el d20 de la app con el modificador del héroe,
            más un bonificador o un penalizador; o tus propios dados y luego
            «Éxito» o «Fallo». Detrás, a menudo, una escala de mano.
          </li>
          <li>
            <strong>Descansar</strong>: corto (1 hora, con los dados de golpe) o
            largo (8 horas). El d6 dice si te molestan: 1 para un descanso
            corto, 1 o 2 para un descanso largo, que entonces solo cuenta como
            un descanso corto. Si te molestan, aparece un encuentro.
          </li>
          <li>
            <strong>Escalas de mano y niveles</strong>: una mazmorra puede tener
            varios niveles, uno debajo de otro. Una escala de mano une dos
            niveles en el mismo sitio; sobre ella aparecen los botones Subir y
            Bajar junto a Acción.
          </li>
          <li>
            <strong>El editor</strong>: pestañas Nivel 1, Nivel 2… («+ Nivel»
            añade uno debajo), los pinceles Escala de mano (⇅) y Pasadizo
            secreto (?); un ⇅ pálido señala una escala de mano o una escalera
            justo encima o debajo, para alinearlas. El pincel{" "}
            <strong>! Disparador</strong>: toca la casilla donde debe estar
            el héroe y luego describe la regla. Mirando hacia qué dirección (o
            cualquiera), qué verbo, qué objeto; la prueba: ninguna, una tirada
            (una característica o una habilidad, y su CD) o un objeto que tener
            en la mochila; luego lo que ocurre en caso de éxito y en caso de
            fallo: abrir un pasadizo secreto, dar un objeto, un tesoro, un
            encuentro (una criatura concreta o una al azar), una trampa o nada,
            con tu texto. «Una sola vez» lo quita tras un éxito. En la
            cuadrícula, un «!» dorado marca las casillas que tienen uno.
          </li>
          <li>
            Bajo un lugar de la gesta (insignia Lugar, allí mismo): «Explorar
            sus profundidades» abre la mazmorra de ese lugar, la misma en cada
            visita. La partida se guarda sola y va en la copia de seguridad.
          </li>
          <li>
            <strong>Un lugar y su mazmorra</strong>: cualquier lugar (la bodega
            de una posada, la cripta de un pueblo…) puede tener una de tus
            mazmorras dibujadas o importadas. Únelos en la ficha del lugar
            (libro de lugares, «Su mazmorra»), en el editor o al crear el lugar
            a la llegada. Allí mismo, el botón pasa a ser «Bajar:» seguido del
            nombre de la mazmorra. Un lugar subterráneo, unas ruinas, una
            fortaleza o un santuario sin mazmorra unida proponen tus mazmorras
            libres, o una mazmorra al azar. Un lugar lleva a una sola entrada.
          </li>
          <li>
            <strong>Varias entradas</strong>: una mazmorra dibujada o importada
            puede tener varias casillas Entrada, cada una unida a su lugar en
            el editor («La entrada 2 lleva a…»), como la puerta de Durin y la
            salida tras el puente de Khazad-dûm. Bajas por la entrada del lugar
            donde estás; por la misma puerta que la última vez, sigues donde
            estabas. Siempre es la misma partida: lo visto, abierto o
            desencadenado sigue así. En una entrada unida a un lugar,{" "}
            <strong>Salir en</strong> seguido del nombre del lugar lleva allí a
            la Comunidad: una línea en el diario, una visita en el libro, y la
            jornada sigue, allí mismo.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "des",
    icone: "des",
    titre: "Los dados",
    contenu: (
      <>
        <p>
          La pestaña <strong>Dados</strong>: toca un dado para añadirlo, tiene
          su propia línea; vuelve a tocarlo para añadir otro. Cada línea tiene
          su −, su + y su cruz, y la línea <strong>Bonificador</strong> suma un
          bonificador o un penalizador al total: es la regla de oro de la app,
          en cualquier sitio donde elijas dados. Luego{" "}
          <strong>Tirar</strong>: «2d6 + 1d4 + 3» en un solo gesto, el total y
          el detalle de cada línea.
        </p>
        <p>
          La combinación se queda después de la tirada: vuelves a tirar de un
          gesto, y la gran cruz la vacía. Un d20 solo también se puede tirar
          con Ventaja o Desventaja. El reloj de arena <strong>⧗</strong>,
          discreto junto al resultado, abre el historial de las últimas
          tiradas.
        </p>
        <p>
          Cada dado tiene su forma y su color: d4 verde, d6 marfil, d8 azul,
          d10 morado, d12 rojo, d20 naranja, d100 turquesa. Un 20 natural
          brilla en oro, un 1 natural tiembla en rojo.
        </p>
      </>
    ),
  },
  {
    id: "oracle",
    icone: "oracle",
    titre: "El Oráculo",
    contenu: (
      <>
        <p>
          Solo en la mesa, ¿quién responde a las preguntas? El Oráculo, arriba
          de la pestaña <strong>Dados</strong>. Haz tu pregunta (o guárdala en
          la cabeza), elige su probabilidad, de <em>Imposible</em> a{" "}
          <em>Seguro</em>, y consulta. La respuesta: <strong>sí</strong> o{" "}
          <strong>no</strong>, a veces con matices: «sí, pero…», «no, y…».
        </p>
        <p>
          El <strong>caos</strong> (de 1 a 9, 5 al principio) inclina la
          balanza hacia el sí a medida que sube, y hace surgir{" "}
          <strong>golpes del destino</strong>: un doble en el d100 (11, 22,
          33…) cuya cifra no supera el caos. El destino tira primero de tus
          libros (un hilo abierto, un PNJ, un lugar, un héroe) y luego te da
          dos palabras que interpretar.
        </p>
        <p>
          Cada gesta tiene su propio caos. Ajústalo con − y +, o en el{" "}
          <strong>Crepúsculo</strong>: una jornada bajo control, baja; descontrolada,
          sube.
        </p>
        <p>
          Los botones de <strong>inspiración</strong> sacan palabras cuando te
          atascas: una acción y un tema, dos descriptores, un personaje, un
          lugar y su ambiente. Las tablas son originales, escritas para
          Questaria.
        </p>
      </>
    ),
  },
  {
    id: "questadex",
    icone: "questadex",
    titre: "El Questadex",
    contenu: (
      <>
        <p>
          La colección de Questaria: Grimorio, pestaña{" "}
          <strong>❖ Questadex</strong>. La llenas a tu manera, cuando quieras:
          nada exige una foto, en ningún momento.
        </p>
        <ul>
          <li>
            <strong>Las criaturas</strong>, numeradas mundo por mundo (N.º 001,
            N.º 002…, en orden alfabético). Las que tienen su foto se muestran,
            con el nombre del color de su categoría; las demás se quedan en
            silueta «???». Un contador por mundo y por categoría («7 / 64
            raras»), y Todas, Vistas o Por ver. Toca una casilla para abrir la
            ficha, donde el marco dorado espera su foto.
          </li>
          <li>
            <strong>Los álbumes</strong>: Héroes, PNJ, Lugares, Objetos
            mágicos, Altos y acontecimientos, Mazmorras, Aventuras, Gestas.
            Cada álbum dice dónde está su marco dorado.
          </li>
          <li>
            <strong>Dónde están los marcos</strong>: en la ficha de un héroe
            (Comunidad), de un PNJ (libro de PNJ), de un lugar (libro de
            lugares, y allí mismo con la insignia Lugar), de un objeto mágico
            (Inventario y Reglas: el mismo objeto conserva la misma foto), en
            un alto de Camino o un acontecimiento (en el diario), y en las
            listas de Mazmorras, Aventuras y gestas.
          </li>
          <li>
            Todas estas fotos alimentan <strong>el Ensueño</strong> y van en tu
            copia de seguridad.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "songe",
    icone: "songe",
    titre: "El Ensueño",
    contenu: (
      <>
        <p>
          El salvapantallas de Questaria, a la antigua: pestaña Dados y luego{" "}
          <strong>✦ Ensueño</strong>. Las fotos de tu Questadex desfilan en
          cuadros animados, a pantalla completa, y la pantalla se queda
          encendida. Pon tu música, lánzalo y déjate llevar.
        </p>
        <ul>
          <li>
            <strong>Despierta con 25 fotos</strong>, sumando todas las familias
            elegidas: un indicador las cuenta. Cada imagen añadida a tu
            Questadex, cuando y como quieras, lo acerca a su despertar.
          </li>
          <li>
            <strong>Once cuadros</strong>: Lenta deriva (el retrato se desliza
            entre polvo de oro), Brasas (junto al fuego), Bruma (el monstruo
            sale de la niebla), Vidriera (siete paneles verticales engastados
            en oro), Fósforo (verde sobre negro, la pantalla de la Mazmorra),
            Constelación (un medallón de oro bajo las estrellas, girado hacia
            la parte de arriba del retrato, donde está la cara, y a veces una
            estrella fugaz), Persianas (siete lamas horizontales que se
            deslizan por turnos), Mosaico (36 teselas colocadas al azar),
            Espiral (las teselas nacen en el centro y se enroscan), Tormenta
            (bajo la lluvia, cada relámpago desvela al monstruo) y Pergamino
            (una vitela que se desenrolla, el retrato en tinta sepia).
          </li>
          <li>
            <strong>La leyenda</strong>: el nombre (para una criatura, del color
            de su categoría: gris, verde, azul, morado, dorado) y luego su
            detalle: el VD, el tipo y el mundo de una criatura, la especie y
            la clase de un héroe, el tipo de un lugar…
          </li>
          <li>
            <strong>Despertar</strong>: toca la pantalla y luego Pausa,
            Siguiente o Despertar. Con teclado: Espacio para la pausa, flecha
            derecha para el siguiente, Escape para salir.
          </li>
          <li>
            <strong>El editor</strong>: «Nuevo» crea tu propio ensueño. Elige
            sus cuadros, cuántos segundos por retrato (de 5 a 20), el orden (al
            azar, de la A a la Z, de común a legendaria), la leyenda, el polvo,
            las brasas y las estrellas (de ninguno a muchos), la hora en una
            esquina, las familias de fotos de las que tira (criaturas, héroes,
            PNJ, lugares, objetos mágicos, altos y acontecimientos, mazmorras,
            aventuras, gestas) y, para las criaturas, solo ciertos mundos o
            ciertas categorías. También necesita 25 fotos con esas elecciones.
            «El Ensueño de Questaria» siempre está ahí, con todo.
          </li>
          <li>
            <strong>Los universos</strong>: toca un universo para excluirlo
            (tachado, ✕), tócalo de nuevo para recuperarlo. Marca «Un solo
            universo» y elígelo: el Ensueño solo muestra sus criaturas, fotos y
            vídeos.
          </li>
          <li>
            <strong>Los vídeos</strong>: una ficha con su vídeo corto lo
            reproduce en los cuadros que muestran el retrato entero (lenta
            deriva, brasas, bruma, fósforo, tormenta, pergamino); en los demás
            se ve su primera imagen.
          </li>
          <li>
            <strong>La mesa de montaje</strong>: bajo los ensueños, monta tus
            fotos y vídeos, solo para ti. «Nuevo montaje» y luego «Añadir
            planos»: toca las fotos y los vídeos en el orden que quieras (▶
            marca un vídeo). Cada foto lleva un cuadro del Ensueño y una
            duración (de 2 a 30 s); cada vídeo, un número de vueltas (×1 a
            ×20), reproducidas con su bucle. ↑ ↓ reordenan, ✕ quita. El nombre
            de cada plano abajo, y volver a empezar al final, si quieres.
            «Reproducir» lo proyecta a pantalla completa; toca la pantalla para
            pausar, ir al plano anterior o siguiente, o salir. Los montajes van
            en tu copia de seguridad.
          </li>
          <li>
            <strong>Dos medios en un plano</strong>: «＋ Segundo medio» añade un
            segundo, foto o vídeo. Cuatro cortes: por una u otra diagonal, por
            el centro a lo alto, o en dos a lo ancho, con un fino trazo en el
            corte. El plano dura lo que dura el primer medio.
          </li>
          <li>
            <strong>Efecto HUB</strong>: un filtro, plano a plano, en homenaje a
            los créditos de los juegos de los años 2000. La imagen se vuelve una
            viñeta de cómic (la tinta de las sombras, un color franco con trama
            de puntos, un claro crema, un trazo en los contornos). Llena la
            pantalla y se desliza despacio tras un plano negro recortado con
            viñetas inclinadas: máscaras que se abren una tras otra para dejarla
            ver y se cierran antes del plano siguiente. Cada plano toma su color
            y su composición (una viñeta grande, dos, tres bandas, una viñeta y
            un medallón, dos columnas), por turnos.
          </li>
          <li>
            <strong>La música</strong>: «Cargar música» pone música al montaje (MP3, m4a, AAC o WAV). En
            iPhone, el archivo debe estar en la app Archivos (iCloud Drive o En
            mi iPhone): las canciones de la app Música no son accesibles para
            los sitios web.
            Sube con suavidad, vuelve a empezar si el montaje se repite y se
            apaga con «Fin». Va en tu copia de seguridad con el montaje.
          </li>
          <li>
            <strong>El cartón de apertura</strong>: «＋ Presentado por,
            interpretado por…» propone tres líneas; cambia los papeles como
            quieras, añade o quita líneas. Solo se muestran las que tienen un
            nombre. En la proyección aparecen despacio sobre el primer plano,
            una tras otra, el tiempo de leerlas; el primer plano dura lo
            necesario.
          </li>
          <li>
            <strong>La película</strong>: «⤓ Película», en la lista de montajes,
            convierte el montaje en vídeo, MP4 cuando el teléfono sabe
            escribirlo, con el cartón, los cortes, el efecto HUB, los fundidos y
            la música. Va a tiempo real: mantén la pantalla encendida y
            Questaria abierta. Luego «Guardar o compartir» (en iPhone, «Guardar
            vídeo» la guarda en Fotos) o «Descargar». En la película, las fotos
            solas se deslizan en lenta deriva, sea cual sea su cuadro.
          </li>
          <li>
            <strong>Démo Quest</strong>: otro efecto, plano a plano, en homenaje a
            las demos de los ordenadores de 8 bits. Arriba y abajo, dos bordes
            donde ondulan barras de raster, un color por línea; en el de abajo,
            tu texto se desplaza en píxeles gordos. Escríbelo bajo el botón;
            puedes volver cuando quieras para cambiarlo o corregirlo. Un plano
            lleva el efecto HUB o el Démo Quest, no los dos; la película los
            conserva.
          </li>
          <li>
            <strong>Las transiciones</strong>: cada plano tiene, arriba, su
            transición de entrada (↘ Entrada) y, abajo, la de salida
            (↗ Salida). Por defecto, ninguna. A elegir: fundido a negro,
            fundido a blanco, cortinilla, iris, zoom o persiana. La entrada
            abre el plano al empezar y la salida lo cierra al acabar, en un
            segundo (menos en un plano muy corto); la película las conserva.
          </li>
          <li>
            <strong>Cortar, copiar, pegar</strong>: «✂ Cortar, copiar, pegar»
            abre la barra de edición. Marca uno o varios planos y luego
            «✂ Cortar» (salen del montaje) o «⧉ Copiar»; aparecen botones
            «⤵ Pegar aquí» entre los planos, al principio y al final. El plano
            pegado lo conserva todo (duración, corte, HUB, Démo Quest,
            transiciones). El portapapeles se mantiene mientras Questaria está
            abierta: puedes pegar en otro montaje. «↶ Deshacer» vuelve atrás,
            una edición cada vez.
          </li>
          <li>
            <strong>Los subtítulos</strong>: «💬 Subtítulos» en un plano abre su
            línea de tiempo (la duración del vídeo × sus pasadas, o la de la
            foto), con la vista previa del plano en el instante del cursor.
            Desliza el cursor (a la décima de segundo, −0,1 / +0,1) y luego
            «＋ Aquí»: el subtítulo empieza ahí y se queda hasta el siguiente (el
            último, hasta el final del plano); un subtítulo vacío hace un
            silencio. Hasta 600 caracteres cada uno. El anterior se desvanece y
            luego aparece el nuevo. «▶ Reproducir» comprueba el ritmo. Se ven
            con la tipografía de Questaria, en la proyección y en la película, y
            siguen al plano que se copia o se mueve.
          </li>
          <li>
            <strong>Los combates vivos</strong> (Beta): bajo las películas de la mesa,
            «⚔ Nuevo combate vivo» abre el Questamático sobre el combate
            preparado en la pestaña Combate del Grimorio (añade antes a los
            combatientes), con la casilla «🎬 Combate vivo» marcada; también se
            puede marcar directamente en el Questamático. El combate se juega
            como siempre (dados, regla de oro, héroes jugados a mano), pero se
            detiene tras cada acción: ataque, conjuro, tirada de salvación
            contra la muerte (con la caída que provoque). «Secuencia o foto»
            añade uno o varios medios seguidos, en el orden en que los tocas:
            los planos de las películas de la mesa, con todos sus ajustes
            (corte, filtro, subtítulos, transiciones), o las fotos y vídeos de
            las fichas: solo las de las fichas del combate (héroes, antagonistas, criaturas); «Ver todo» lo abre todo; ✕ quita uno.
            Bajo cada secuencia, − y + ajustan cuántas veces se repite (una vez
            al principio, veinte como mucho). «💬 Subtítulos de estos planos»:
            «+ Texto» añade un subtítulo, luego otro, y así sucesivamente (✕
            quita uno); se reparten, a partes iguales y en orden, toda la
            duración de los planos de la acción, bucles incluidos, y sustituyen
            los subtítulos que esos planos tenían en su película. Una acción
            sin medios los muestra en su cartón, que dura lo bastante para
            leerlos. «Continuar» pasa al siguiente
            combatiente, «Dejar que termine solo» ya no se detiene. El combate
            se guarda a cada paso, bajo las películas: «Volver a ver» lo
            proyecta como una película (cada acción sobreimpresa en sus medios,
            sola sobre el negro cuando no tiene), «⤓ Película» lo convierte en
            vídeo, «Renombrar», «Borrar». La copia de seguridad lo guarda.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "stats",
    icone: "des",
    titre: "Las estadísticas",
    contenu: (
      <>
        <p>
          Pestaña Dados, luego <strong>∿ Datos</strong>: una larga página que
          se desliza, al estilo del Tiempo del iPhone. Para empezar, una
          sección: <strong>los combates</strong>. Las grandes cifras suben,
          las curvas se trazan, las barras crecen.
        </p>
        <ul>
          <li>
            <strong>La crónica de la refriega</strong>: durante un combate,
            cada d20, cada golpe aplicado (quién, a quién, cuánto, con qué
            bonificador, crítico o no), cada curación y cada caída se anotan,
            asalto tras asalto, también cuando juega el Questamático. Al final,
            el balance se va con el combate anotado. Un combate libre no cuenta.
          </li>
          <li>
            <strong>Las tarjetas</strong>: el último combate asalto a asalto
            (daño causado y recibido), la curva de PG perdidos por la
            Comunidad, los héroes (causado, recibido, críticos), los críticos,
            el golpe más fuerte, el bonificador de daño, la media del d20 en su
            indicador, las victorias, los PX, las curaciones, la duración real,
            la precisión, los asaltos y los PG combate tras combate, las veinte
            caras del d20, los adversarios más enfrentados.
          </li>
          <li>
            <strong>Esta gesta o todas</strong>: un toque cambia el alcance.
            Los combates de antes de la 6.28 ya dan sus asaltos, sus PG
            perdidos, sus PX y sus adversarios; el detalle de los golpes llega
            con los siguientes.
          </li>
          <li>
            <strong>Las páginas</strong>: arriba, «1 · Combates» (todo lo
            anterior) y «2 · Bestiario». La página 2: cuántas fichas tiene el
            Bestiario, monstruos y antagonistas (héroes y criaturas); el balance
            de los combates de todas las gestas, un anillo amarillo que se llena
            de verde (victorias, enemigos en fuga incluidos), naranja (huidas de
            la Compañía) y rojo (derrotas); la parte de cada mundo; las fichas
            por VD, en columnas: toca una columna (o ‹ ›) para ver sus fichas de
            la A a la Z; y las criaturas encontradas, es decir enfrentadas en
            combate, las más enfrentadas primero. Tocar un nombre abre su ficha
            en el Bestiario, y «Volver» devuelve a las Estadísticas, en la misma
            página.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "reglages",
    icone: "reglages",
    titre: "Los ajustes",
    contenu: (
      <>
        <p>
          El botón <strong>Ajustes</strong>, abajo del todo en la pestaña
          Gesta, reúne los pequeños ajustes de la app. Se quedan en este
          móvil.
        </p>
        <ul>
          <li>
            <strong>Idioma</strong>: Français, English, Español o 日本語. Las reglas y
            el bestiario del SRD siguen el idioma elegido; tus mundos, tu
            diario y tus notas se quedan tal como los escribiste. El japonés es
            nuevo: la interfaz está traducida, pero no existe un SRD japonés,
            así que las fichas del SRD (reglas, conjuros, monstruos) y este
            manual se leen en inglés por ahora.
          </li>
          <li>
            <strong>Modo grimorio</strong>: en una tableta en horizontal, o en
            un ordenador, en cuanto la pantalla es lo bastante ancha, las tres
            pestañas se abren una al lado de la otra como una pantalla de DJ: el
            Grimorio a la izquierda, la Gesta en el centro, los Dados a la
            derecha. Cada columna se desplaza por su cuenta, y una tirada hecha
            desde una ficha aparece enseguida en la columna de los Dados, con
            sus daños listos para tirar. Durante un combate, el combate se
            juega en el centro (una pestaña «✦ Gesta» te devuelve a tu jornada)
            y la ficha de un combatiente, monstruo o héroe, se abre a la
            izquierda en el Grimorio: lees sus ataques sin perder de vista el
            orden de turnos. La pastilla «▦ Mapa de batalla» del combate
            elige uno de tus mapas de batalla, o crea uno: se abre a la
            derecha, en la pestaña «▦ Mapa» de los Dados. Allí se te proponen
            tus combatientes: toca un nombre, luego el mapa, y su ficha queda
            colocada, a su tamaño y en su bando. Se tumba sola cuando cae a
            0 PG, y el asalto del mapa sigue al del combate. Al terminar el
            combate, la pestaña se va; el mapa de batalla conserva sus fichas
            (↺ para quitarlas todas). Vuelve a poner la tableta en vertical
            y recuperas las pestañas abajo. Activado por defecto; desmárcalo
            para conservar las pestañas.
          </li>
          <li>
            <strong>Modo corrector</strong>: añade el <strong>Léxico</strong>{" "}
            a los libros del Grimorio (§). Busca una frase tal como la viste en
            pantalla, o un término del glosario, tócala y corrígela en el idioma
            de la app. Los elementos entre llaves ({"{nom}"}, {"{n}"}…) deben
            quedarse: la app rechaza una corrección que los pierda. El original
            nunca se toca: «Restaurar el original» para una frase, «Restaurarlo
            todo» para el idioma, y la casilla «Solo mis correcciones» para
            revisarlas. Tus correcciones se quedan en este dispositivo y van en
            tu copia de seguridad. Desactivado por defecto.
          </li>
          <li>
            <strong>Fondos de pantalla</strong>: marca «Una foto de fondo en las
            pantallas esenciales» y elige una foto para cada una: la Gesta, la
            Comunidad, el Bestiario, el Questadex, el Atlas, los Conjuros, el
            Combate, las Reglas, los Dados. Queda velada para que todo se lea; el
            paisaje del viaje conserva su sitio arriba de la Gesta. Se guarda más
            grande que la pantalla: con «El fondo va y viene, despacio», se mece
            lentamente, a lo ancho y a lo alto, a dos ritmos distintos. Quieta y
            desmarcada por defecto; en modo grimorio se usa el fondo de la Gesta.
            Los fondos van en tu copia de seguridad.
          </li>
          <li>
            <strong>Volver a ver la bienvenida</strong>: las cinco pantallas
            del primer arranque («… el Universo de los universos»), para
            volver a verlas cuando quieras, por ejemplo para enseñárselas a
            alguien.
          </li>
          <li>
            <strong>Sonido de los dados</strong> (también bajo los dados).
          </li>
          <li>
            <strong>Diario abierto al llegar</strong>: el diario de la pantalla
            de inicio desplegado o plegado.
          </li>
          <li>
            <strong>El paisaje del viaje</strong>: mostrado u oculto en lo alto
            de la gesta, sus sonidos por oleadas en el inicio (desmarcados por
            defecto), el canto del viaje (marcado por defecto), su vida en tiempo real (el sol, la luna y las estrellas
            de tu reloj, la nieve que baja por las montañas hora tras hora:
            deja el teléfono en el campamento y mira; desmarcado por defecto), y su dibujo: colinas en capas
            (por defecto) o alambre, con el color de la Mazmorra.
          </li>
          <li>
            <strong>Fichas plegadas</strong>: en la ficha de una criatura,
            Rasgos, Acciones y lo demás cerrados al principio (por defecto).
          </li>
          <li>
            <strong>Viaje</strong>: las <strong>raciones</strong> (una ración
            por cada noche en el campamento) y la{" "}
            <strong>marcha forzada</strong> (más allá de 8 h de camino, una
            tirada de salvación de Constitución por hora o, si no, un nivel de
            Cansancio). Las dos están activadas por defecto; desmárcalas si tu
            mesa no las juega.
          </li>
          <li>
            <strong>Mapas</strong>: los ornamentos (rosa de los vientos, cartela
            y escala).
          </li>
          <li>
            <strong>Mazmorra</strong>: la posición y la dirección mostradas, el
            juego de muros por defecto (el Clásico, o un juego dibujado), el
            color del alambre (verde, o naranja como el Bull Micral), la
            frecuencia de los monstruos sobre la marcha y las huidas permitidas
            en cada descenso (sin límite por defecto, o 1, 3, 5), y los tiempos
            permitidos bajo el cielo abierto (todos marcados por defecto), y sus
            sonidos. «Mazmorras en color» (desmarcada por defecto) pinta las
            mazmorras en lugar del alambre: bajo tierra, la piedra labrada, las
            losas y la bóveda, la antorcha que titila y la oscuridad más allá;
            fuera, la hierba, los árboles (muertos en la ciénaga), las rocas, los
            setos frondosos, los juncos de la ciénaga, el agua que se riza
            (helada bajo la nieve), y el cielo a la hora del teléfono con sus
            nubes o estrellas, velado por el tiempo; en la ciudad, la calzada,
            los pasos de peatones, las aceras, las paradas, las fachadas y sus
            ventanas (encendidas al anochecer). La bruma se traga lo lejano. Los
            juegos de muros dibujados siguen siendo para el alambre.
          </li>
          <li>
            <strong>Beta</strong>: la casilla «Beta: mostrar las novedades en pruebas», abajo del todo.
            Desmarcada (por defecto), las novedades aún en pruebas quedan ocultas: las mazmorras de ciudad (su
            creación y las ya hechas), los combates vivos (la casilla del Questamático y su sección en la mesa
            de montaje), el estilo Ciénaga y las mazmorras Naturaleza y Mar. Nada se borra: al marcarla de nuevo,
            todo vuelve.
          </li>
          <li>
            <strong>Las insignias</strong> han pasado a Gesta, en «La Inspiración Celeste», justo antes del Diario.
          </li>
        </ul>
      </>
    ),
  },
  {
    id: "sauvegarde",
    icone: "sauvegarde",
    titre: "Copia de seguridad y limpieza",
    contenu: (
      <>
        <p>
          Tu partida solo vive en este móvil. El botón{" "}
          <strong>Copia de seguridad</strong> de la pantalla de inicio crea un
          archivo: guárdalo en Archivos o en iCloud. La app te lo recuerda en
          el Crepúsculo cuando la última copia empieza a ser antigua.
        </p>
        <p>
          <strong>Restaurar</strong> sustituye toda la partida por la del
          archivo: la app pide confirmación antes.
        </p>
        <p>
          <strong>Hacer limpieza</strong>, en la misma pantalla, borra una
          gesta de prueba o una aventura que ya no quieres: su diario, sus
          combates, sus fotos, sus hilos, pistas y objetos, y los lugares o PNJ
          que solo aparecieron allí. <strong>Empezar de cero</strong> borra de
          una vez todas las gestas, los libros y la bolsa.
        </p>
        <p>
          En los dos casos, tus héroes se quedan como están: misma ficha, mismo
          nivel, mismos PX. Tus mundos, criaturas, conjuros y mapas también. La
          app muestra lo que se va a ir antes de borrar; es definitivo, así que
          haz primero una copia.
        </p>
      </>
    ),
  },
  {
    id: "souci",
    icone: "relancer",
    titre: "Si algo falla",
    contenu: (
      <ul>
        <li>
          <strong>Pantalla negra con una insignia</strong>: cierra Safari del
          todo (deslízalo hacia arriba en el selector de apps) y vuelve a tocar
          la insignia. Casi siempre es una versión antigua que se quedó en
          memoria.
        </li>
        <li>
          <strong>Marco «¡Uy!»</strong>: haz una captura de pantalla del marco
          y envíala, luego toca Reintentar.
        </li>
        <li>
          <strong>«El archivo se había dormido»</strong>: Safari a veces corta
          el enlace con tus datos cuando la app se queda dormida mucho tiempo.
          No se pierde nada: Questaria vuelve a abrir el archivo sola (y en
          cuanto vuelves a la app tras 30 segundos fuera); toca Reanudar para
          recargar la pantalla.
        </li>
        <li>
          <strong>«El registro de la insignia no termina»</strong>: cierra la
          app y Safari, vuelve a abrir y toca de nuevo.
        </li>
        <li>
          <strong>Insignia sin reacción</strong>: el modo avión corta la
          lectura NFC en iPhone. Desactiva mejor la wifi y los datos móviles.
        </li>
        <li>
          <strong>Banda «Nueva versión»</strong>: tócala, la app se recarga.
          Luego cierra Safari.
        </li>
      </ul>
    ),
  },
  {
    id: "publier",
    icone: "partager",
    titre: "Anexo · Publicar una actualización",
    contenu: (
      <>
        <p>
          Claude envía un archivo .patch. En la consola cmd, en la carpeta del
          proyecto:
        </p>
        <pre class="notice-code">
          {[
            "git branch",
            "git am %USERPROFILE%\\Downloads\\NOMBRE-DEL-PATCH.patch",
            "git push",
            "git switch main",
            "git merge v1",
            "git push",
            "git switch v1",
          ].join("\n")}
        </pre>
        <ol>
          <li>
            <code>git branch</code>: la estrella debe estar delante de{" "}
            <strong>v1</strong>.
          </li>
          <li>
            <code>git am</code> aplica el patch: «Applying: …» sin error.
          </li>
          <li>
            Los dos push publican v1 y luego main; al final vuelves a v1.
          </li>
          <li>
            En GitHub, pestaña <strong>Actions</strong>: espera la marca verde.
          </li>
          <li>
            En el móvil: abre la app, toca «Nueva versión» y luego{" "}
            <strong>cierra Safari del todo</strong>.
          </li>
        </ol>
      </>
    ),
  },
  {
    id: "credits",
    icone: "notice",
    titre: "Créditos",
    contenu: (
      <>
        <ul class="credits">
          <li>
            <strong>Concepto original</strong> - Emmanuel Perez
          </li>
          <li>
            <strong>Diseño y dirección del proyecto</strong>: Emmanuel Perez
          </li>
          <li>
            <strong>Código</strong>: <span class="credits-noms"><span>Claude AI</span><span>Emmanuel Perez</span></span>
          </li>
        </ul>
        <p class="contexte">
          <MentionSrd />
        </p>
        <p class="contexte">
          <MentionPolice />
        </p>
      </>
    ),
  },
  {
    id: "merci",
    icone: "soin",
    titre: "Agradecimientos",
    contenu: (
      <PageMerci
        dedicace="A MJ. Quién mejor que tú ha comprendido la importancia de conservar la infancia."
        paragraphes={[
          "Doy las gracias a mis padres por su paciencia y todo su apoyo.",
          "A mi hija mayor, por estar ahí desde siempre, por su amor y su apoyo inquebrantable.",
          "A mi hijo, por haber contrariado a su madre amando como se debe los videojuegos.",
          "A mi pequeña, por haber iniciado sin saberlo este bonito proyecto.",
          "A mi hermano, mi cuñada y mis sobrinos, por su valiosa ayuda.",
          "Al resto de mi familia, por aceptarme tal como soy.",
          "A todos, gracias, y no me olvido de deciros que os quiero.",
          <>
            Y por último, pero no por ello menos importante…
            <br />
            Doy las gracias a Claude por todo lo que hemos logrado y construido juntos.
          </>,
        ]}
        envoi="¡A todos, buena gesta!"
        signature="Emmanuel"
        credits={{
          titre: "Créditos",
          roles: [
            { role: "Concepto original", noms: ["Emmanuel Perez"] },
            { role: "Diseño y dirección del proyecto", noms: ["Emmanuel Perez"] },
            { role: "Código", noms: ["Claude AI", "Emmanuel Perez"] },
          ],
          mentions: [<MentionSrd />, <MentionPolice />],
        }}
      />
    ),
  },
];
