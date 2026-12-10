// =====================================================================
//  AQUÍ EDITAS EL JUEGO  ✏️
//  - Cambia el texto que está entre comillas "así".
//  - Cada respuesta va así:  ["Texto de la respuesta", puntos],
//  - Máximo 8 respuestas por pregunta.
//  - multiplicador: 1 = sencilla, 2 = doble, 3 = triple.
//  - No borres las comas ni los corchetes [ ]  😉
// =====================================================================

window.JUEGO = {
  titulo: "100 Abogados Dijeron · Edición Navideña MMI",

  // Segundos del cronómetro (tecla T o botón en el celular)
  segundosCronometro: 30,

  // Nombres que aparecen al inicio (los puedes cambiar también en pantalla)
  equipos: ["Los Litigantes", "Los Notarios"],

  rondas: [
    {
      pregunta: "Menciona algo que nunca falta en una posada",
      multiplicador: 1,
      respuestas: [
        ["Piñata", 38],
        ["Ponche", 26],
        ["Tamales", 12],
        ["Villancicos / la letanía", 9],
        ["Bolsitas de dulces", 6],
        ["Luces de bengala", 5],
        ["Atole", 3],
      ],
    },
    {
      pregunta: "Algo que hace un godínez en cuanto llega a la oficina",
      multiplicador: 1,
      respuestas: [
        ["Servirse un café", 31],
        ["Revisar el celular", 19],
        ["Saludar a todos", 14],
        ["Prender la compu", 11],
        ["Desayunar en su lugar", 10],
        ["Quejarse del tráfico", 8],
        ["Checar entrada", 5],
      ],
    },
    {
      pregunta: "Una excusa para llegar tarde al trabajo",
      multiplicador: 1,
      respuestas: [
        ["El tráfico", 36],
        ["El Metro / el transporte", 18],
        ["No sonó la alarma", 13],
        ["La lluvia", 10],
        ["Una marcha", 8],
        ["Llevar a los niños a la escuela", 6],
        ["Se ponchó la llanta", 4],
      ],
    },
    {
      pregunta: "Algo que siempre dice un abogado",
      multiplicador: 1,
      respuestas: [
        ["\"Depende\"", 34],
        ["\"Con fundamento en…\"", 18],
        ["\"Nos vemos en tribunales\"", 14],
        ["\"Hay que revisar el contrato\"", 11],
        ["\"Sin perjuicio de…\"", 8],
        ["\"Son mis honorarios\"", 7],
        ["\"Me reservo el derecho\"", 5],
      ],
    },
    {
      pregunta: "Algo que encuentras en el escritorio de un abogado",
      multiplicador: 1,
      respuestas: [
        ["Expedientes / papeles", 30],
        ["Códigos / leyes", 20],
        ["Taza de café", 15],
        ["Sellos", 10],
        ["Post-its", 8],
        ["Plumas", 7],
        ["Foto de la familia", 5],
      ],
    },
    {
      pregunta: "Dónde come un godínez a la hora de la comida",
      multiplicador: 1,
      respuestas: [
        ["La fonda / comida corrida", 33],
        ["Puesto de tacos", 21],
        ["En su escritorio", 15],
        ["Su tupper de casa", 12],
        ["Las tortas de la esquina", 8],
        ["En el Oxxo", 6],
        ["No come", 3],
      ],
    },
    {
      pregunta: "Algo que haces en una junta que pudo ser un correo",
      multiplicador: 2,
      respuestas: [
        ["Ver el celular", 35],
        ["Fingir que tomas notas", 18],
        ["Bostezar", 14],
        ["Ver el reloj", 11],
        ["Hacer garabatos", 8],
        ["Botanear", 6],
        ["Dormirte con los ojos abiertos", 4],
      ],
    },
    {
      pregunta: "Un trámite de gobierno que todos odian",
      multiplicador: 2,
      respuestas: [
        ["El SAT / la declaración", 32],
        ["La licencia de manejo", 18],
        ["El pasaporte", 15],
        ["La verificación", 12],
        ["La INE", 8],
        ["El acta de nacimiento", 6],
        ["El predial", 5],
      ],
    },
    {
      pregunta: "Algo que no falta en la comida de fin de año de la oficina",
      multiplicador: 2,
      respuestas: [
        ["El intercambio de regalos", 30],
        ["El tequila / las chelas", 22],
        ["La rifa", 15],
        ["El karaoke", 12],
        ["El que se pasa de copas", 9],
        ["El pozole", 5],
        ["Las fotos para el grupo", 3],
      ],
    },
    {
      pregunta: "Qué haces con el aguinaldo",
      multiplicador: 3,
      respuestas: [
        ["Pagar la tarjeta / deudas", 34],
        ["Regalos de Navidad", 22],
        ["Ahorrarlo", 13],
        ["Irte de viaje", 11],
        ["Comprar ropa", 8],
        ["Se va en las posadas", 6],
        ["Comprar una pantalla", 4],
      ],
    },
    {
      pregunta: "Algo que se escribe en el grupo de WhatsApp de la oficina",
      multiplicador: 3,
      respuestas: [
        ["\"Buenos días\"", 30],
        ["\"Enterado\" / \"Ok\"", 25],
        ["\"Gracias\"", 15],
        ["\"¡Feliz cumpleaños!\"", 10],
        ["\"¿Mañana hay home office?\"", 8],
        ["Memes y stickers", 7],
        ["\"¿Quién se llevó mi tupper?\"", 3],
      ],
    },

    // ----- PREGUNTAS DE RESERVA -----
    // Para usarlas, quita las dos rayitas // del inicio de cada renglón.
    //
    // {
    //   pregunta: "Un taco que pides siempre",
    //   multiplicador: 1,
    //   respuestas: [
    //     ["Pastor", 40], ["Suadero", 18], ["Bistec", 14], ["Campechano", 10],
    //     ["Longaniza", 8], ["Tripa", 6], ["Cabeza", 4],
    //   ],
    // },
  ],
};
