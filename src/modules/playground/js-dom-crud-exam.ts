import { ExamVersion, ExamQuestion } from '../../entities/exam-version.entity';

/**
 * Andamiaje del examen "JavaScript — DOM, ciclos y CRUD".
 *
 * Sigue el MISMO patrón que `buildHtmlArrayExamFiles`: un único `index.html` con un menú que
 * muestra y oculta secciones (`nav.js`), y un `.js` por ejercicio dentro de `src/`. Es
 * deliberado: la vista previa del playground renderiza siempre el primer `.html` del proyecto,
 * así que tres `index.html` en carpetas separadas —que es como se trabaja en local— dejarían al
 * alumno sin poder ver los ejercicios 2 y 3. Con el menú, el alumno cambia de ejercicio dentro
 * de la propia vista previa.
 *
 * Los tres scripts comparten el ámbito global de la página, así que los ids del DOM y las
 * variables van prefijados por ejercicio para que no se pisen.
 */

interface TemaExamen {
  /** Ejercicio 1: recurso que se consume 15 unidades por vuelta. */
  e1Titulo: string;
  e1Historia: string;
  e1RecursoLabel: string;
  e1CantidadLabel: string;
  e1Item: string;
  e1Ok: string;
  e1Fallo: string;
  e1ResumenOk: string;
  e1ResumenFallo: string;
  e1ResumenResto: string;
  /** Ejercicio 2: 5 objetos con 3 atributos numéricos y clasificación por promedio. */
  e2Titulo: string;
  e2Historia: string;
  e2Entidad: string;
  e2EntidadPlural: string;
  e2Campos: [string, string, string];
  e2Labels: [string, string, string];
  e2Datos: [string, number, number, number][];
  e2Clases: [string, string, string];
  /** Ejercicio 3: CRUD. */
  e3Titulo: string;
  e3Entidad: string;
  e3EntidadPlural: string;
  e3CampoTexto: string;
  e3CampoTextoLabel: string;
  e3CampoNum: string;
  e3CampoNumLabel: string;
  e3Datos: [number, string, string, number][];
  e3PlaceholderNombre: string;
  e3PlaceholderTexto: string;
}

const TEMAS: Record<string, TemaExamen> = {
  'estacion-de-bomberos': {
    e1Titulo: 'Control de salidas de emergencia',
    e1Historia: 'La estación despacha unidades a emergencias. Cada salida consume 15 litros de agua del tanque.',
    e1RecursoLabel: 'Agua disponible (litros)', e1CantidadLabel: 'Cantidad de salidas',
    e1Item: 'Salida', e1Ok: 'despachada', e1Fallo: 'agua insuficiente',
    e1ResumenOk: 'Despachadas', e1ResumenFallo: 'Canceladas', e1ResumenResto: 'Agua restante',
    e2Titulo: 'Evaluación de unidades',
    e2Historia: 'La estación evalúa sus unidades según el estado del motor, la bomba y los neumáticos (sobre 100).',
    e2Entidad: 'Unidad', e2EntidadPlural: 'unidades',
    e2Campos: ['motor', 'bomba', 'neumaticos'], e2Labels: ['Motor', 'Bomba', 'Neumáticos'],
    e2Datos: [['Autobomba 1', 100, 75, 95], ['Autobomba 2', 70, 50, 75], ['Escalera', 85, 80, 90],
              ['Rescate', 95, 70, 80], ['Cisterna', 40, 35, 45]],
    e2Clases: ['Operativa', 'Requiere mantenimiento', 'Fuera de servicio'],
    e3Titulo: 'CRUD de unidades',
    e3Entidad: 'unidad', e3EntidadPlural: 'unidades',
    e3CampoTexto: 'estacion', e3CampoTextoLabel: 'Estación',
    e3CampoNum: 'combustible', e3CampoNumLabel: 'Combustible (0-100)',
    e3Datos: [[1, 'Autobomba 1', 'Central', 90], [2, 'Escalera', 'Norte', 55], [3, 'Rescate', 'Sur', 75]],
    e3PlaceholderNombre: 'Autobomba 2', e3PlaceholderTexto: 'Valle',
  },
  'refugio-de-animales': {
    e1Titulo: 'Reparto de raciones',
    e1Historia: 'El refugio reparte el alimento del día. Cada mascota atendida consume 15 raciones.',
    e1RecursoLabel: 'Raciones disponibles', e1CantidadLabel: 'Cantidad de mascotas',
    e1Item: 'Mascota', e1Ok: 'alimentada', e1Fallo: 'raciones insuficientes',
    e1ResumenOk: 'Alimentadas', e1ResumenFallo: 'Sin alimentar', e1ResumenResto: 'Raciones restantes',
    e2Titulo: 'Evaluación para adopción',
    e2Historia: 'El refugio evalúa a sus mascotas según su salud, su sociabilidad y su nivel de adiestramiento (sobre 100).',
    e2Entidad: 'Mascota', e2EntidadPlural: 'mascotas',
    e2Campos: ['salud', 'sociabilidad', 'adiestramiento'], e2Labels: ['Salud', 'Sociabilidad', 'Adiestramiento'],
    e2Datos: [['Luna', 100, 75, 95], ['Rocco', 70, 50, 75], ['Mia', 85, 80, 90],
              ['Thor', 95, 70, 80], ['Pelusa', 40, 35, 45]],
    e2Clases: ['Lista para adopción', 'Requiere seguimiento', 'No disponible'],
    e3Titulo: 'CRUD de mascotas',
    e3Entidad: 'mascota', e3EntidadPlural: 'mascotas',
    e3CampoTexto: 'especie', e3CampoTextoLabel: 'Especie',
    e3CampoNum: 'salud', e3CampoNumLabel: 'Salud (0-100)',
    e3Datos: [[1, 'Luna', 'Perro', 90], [2, 'Mia', 'Gato', 55], [3, 'Thor', 'Perro', 75]],
    e3PlaceholderNombre: 'Rocco', e3PlaceholderTexto: 'Conejo',
  },
  'museo': {
    e1Titulo: 'Iluminación de salas',
    e1Historia: 'El museo enciende la iluminación de sus salas. Cada sala iluminada consume 15 kWh del cupo diario.',
    e1RecursoLabel: 'Energía disponible (kWh)', e1CantidadLabel: 'Cantidad de salas',
    e1Item: 'Sala', e1Ok: 'iluminada', e1Fallo: 'energía insuficiente',
    e1ResumenOk: 'Iluminadas', e1ResumenFallo: 'A oscuras', e1ResumenResto: 'Energía restante',
    e2Titulo: 'Evaluación de obras',
    e2Historia: 'El museo evalúa sus obras según su estado de conservación, su valor histórico y su demanda del público (sobre 100).',
    e2Entidad: 'Obra', e2EntidadPlural: 'obras',
    e2Campos: ['conservacion', 'valor', 'demanda'], e2Labels: ['Conservación', 'Valor', 'Demanda'],
    e2Datos: [['Retrato azul', 100, 75, 95], ['Paisaje roto', 70, 50, 75], ['Bodegón', 85, 80, 90],
              ['Mural antiguo', 95, 70, 80], ['Boceto dañado', 40, 35, 45]],
    e2Clases: ['En exhibición', 'Requiere restauración', 'En bodega'],
    e3Titulo: 'CRUD de obras',
    e3Entidad: 'obra', e3EntidadPlural: 'obras',
    e3CampoTexto: 'sala', e3CampoTextoLabel: 'Sala',
    e3CampoNum: 'conservacion', e3CampoNumLabel: 'Conservación (0-100)',
    e3Datos: [[1, 'Retrato azul', 'Sala 1', 90], [2, 'Bodegón', 'Sala 2', 55], [3, 'Mural antiguo', 'Sala 2', 75]],
    e3PlaceholderNombre: 'Paisaje roto', e3PlaceholderTexto: 'Sala 3',
  },
  'aerolinea': {
    e1Titulo: 'Programación de vuelos',
    e1Historia: 'La aerolínea programa los vuelos del día. Cada despegue consume 15 toneladas de combustible.',
    e1RecursoLabel: 'Combustible disponible (toneladas)', e1CantidadLabel: 'Cantidad de vuelos',
    e1Item: 'Vuelo', e1Ok: 'programado', e1Fallo: 'combustible insuficiente',
    e1ResumenOk: 'Programados', e1ResumenFallo: 'Cancelados', e1ResumenResto: 'Combustible restante',
    e2Titulo: 'Evaluación de aeronaves',
    e2Historia: 'La aerolínea evalúa sus aeronaves según el estado del motor, el fuselaje y la aviónica (sobre 100).',
    e2Entidad: 'Aeronave', e2EntidadPlural: 'aeronaves',
    e2Campos: ['motor', 'fuselaje', 'avionica'], e2Labels: ['Motor', 'Fuselaje', 'Aviónica'],
    e2Datos: [['HC-101', 100, 75, 95], ['HC-202', 70, 50, 75], ['HC-303', 85, 80, 90],
              ['HC-404', 95, 70, 80], ['HC-505', 40, 35, 45]],
    e2Clases: ['Apta para volar', 'Requiere revisión', 'En tierra'],
    e3Titulo: 'CRUD de vuelos',
    e3Entidad: 'vuelo', e3EntidadPlural: 'vuelos',
    e3CampoTexto: 'destino', e3CampoTextoLabel: 'Destino',
    e3CampoNum: 'ocupacion', e3CampoNumLabel: 'Ocupación (0-100)',
    e3Datos: [[1, 'HC-101', 'Guayaquil', 90], [2, 'HC-202', 'Cuenca', 55], [3, 'HC-303', 'Manta', 75]],
    e3PlaceholderNombre: 'HC-404', e3PlaceholderTexto: 'Loja',
  },
  'laboratorio': {
    e1Titulo: 'Procesamiento de muestras',
    e1Historia: 'El laboratorio procesa las muestras del día. Cada análisis consume 15 mililitros de reactivo.',
    e1RecursoLabel: 'Reactivo disponible (ml)', e1CantidadLabel: 'Cantidad de muestras',
    e1Item: 'Muestra', e1Ok: 'procesada', e1Fallo: 'reactivo insuficiente',
    e1ResumenOk: 'Procesadas', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Reactivo restante',
    e2Titulo: 'Evaluación de equipos',
    e2Historia: 'El laboratorio evalúa sus equipos según su precisión, su calibración y su mantenimiento (sobre 100).',
    e2Entidad: 'Equipo', e2EntidadPlural: 'equipos',
    e2Campos: ['precision', 'calibracion', 'mantenimiento'], e2Labels: ['Precisión', 'Calibración', 'Mantenimiento'],
    e2Datos: [['Microscopio', 100, 75, 95], ['Centrífuga', 70, 50, 75], ['Espectrómetro', 85, 80, 90],
              ['Autoclave', 95, 70, 80], ['Balanza vieja', 40, 35, 45]],
    e2Clases: ['Certificado', 'Requiere calibración', 'Fuera de uso'],
    e3Titulo: 'CRUD de muestras',
    e3Entidad: 'muestra', e3EntidadPlural: 'muestras',
    e3CampoTexto: 'tipo', e3CampoTextoLabel: 'Tipo',
    e3CampoNum: 'pureza', e3CampoNumLabel: 'Pureza (0-100)',
    e3Datos: [[1, 'M-001', 'Sangre', 90], [2, 'M-002', 'Agua', 55], [3, 'M-003', 'Suelo', 75]],
    e3PlaceholderNombre: 'M-004', e3PlaceholderTexto: 'Aire',
  },
  'biblioteca': {
    e1Titulo: 'Gestión de préstamos',
    e1Historia: 'La biblioteca presta los libros del día. Cada préstamo consume 15 ejemplares del fondo disponible.',
    e1RecursoLabel: 'Ejemplares disponibles', e1CantidadLabel: 'Cantidad de préstamos',
    e1Item: 'Préstamo', e1Ok: 'entregado', e1Fallo: 'ejemplares insuficientes',
    e1ResumenOk: 'Entregados', e1ResumenFallo: 'Rechazados', e1ResumenResto: 'Ejemplares restantes',
    e2Titulo: 'Evaluación de colecciones',
    e2Historia: 'La biblioteca evalúa sus colecciones según su conservación, su demanda y su disponibilidad (sobre 100).',
    e2Entidad: 'Colección', e2EntidadPlural: 'colecciones',
    e2Campos: ['conservacion', 'demanda', 'disponibilidad'], e2Labels: ['Conservación', 'Demanda', 'Disponibilidad'],
    e2Datos: [['Clásicos', 100, 75, 95], ['Ciencia ficción', 70, 50, 75], ['Historia', 85, 80, 90],
              ['Infantil', 95, 70, 80], ['Revistas', 40, 35, 45]],
    e2Clases: ['Destacada', 'Requiere revisión', 'Retirada'],
    e3Titulo: 'CRUD de libros',
    e3Entidad: 'libro', e3EntidadPlural: 'libros',
    e3CampoTexto: 'genero', e3CampoTextoLabel: 'Género',
    e3CampoNum: 'disponibilidad', e3CampoNumLabel: 'Disponibilidad (0-100)',
    e3Datos: [[1, 'Cien Años de Soledad', 'Novela', 90], [2, 'Breve Historia del Tiempo', 'Ciencia', 55], [3, 'El Principito', 'Infantil', 75]],
    e3PlaceholderNombre: 'Don Quijote', e3PlaceholderTexto: 'Clásico',
  },
  'gimnasio': {
    e1Titulo: 'Reserva de máquinas',
    e1Historia: 'El gimnasio reserva sus máquinas del día. Cada reserva consume 15 minutos del cupo disponible.',
    e1RecursoLabel: 'Minutos disponibles', e1CantidadLabel: 'Cantidad de reservas',
    e1Item: 'Reserva', e1Ok: 'confirmada', e1Fallo: 'tiempo insuficiente',
    e1ResumenOk: 'Confirmadas', e1ResumenFallo: 'Rechazadas', e1ResumenResto: 'Minutos restantes',
    e2Titulo: 'Evaluación de rutinas',
    e2Historia: 'El gimnasio evalúa sus rutinas según su intensidad, su variedad y su efectividad (sobre 100).',
    e2Entidad: 'Rutina', e2EntidadPlural: 'rutinas',
    e2Campos: ['intensidad', 'variedad', 'efectividad'], e2Labels: ['Intensidad', 'Variedad', 'Efectividad'],
    e2Datos: [['Fuerza', 100, 75, 95], ['Cardio', 70, 50, 75], ['Funcional', 85, 80, 90],
              ['Flexibilidad', 95, 70, 80], ['Principiantes', 40, 35, 45]],
    e2Clases: ['Recomendada', 'Requiere ajuste', 'Descartada'],
    e3Titulo: 'CRUD de socios',
    e3Entidad: 'socio', e3EntidadPlural: 'socios',
    e3CampoTexto: 'plan', e3CampoTextoLabel: 'Plan',
    e3CampoNum: 'asistencia', e3CampoNumLabel: 'Asistencia (0-100)',
    e3Datos: [[1, 'Ana Torres', 'Mensual', 90], [2, 'Luis Vega', 'Anual', 55], [3, 'Eva Ríos', 'Trimestral', 75]],
    e3PlaceholderNombre: 'Carlos Pita', e3PlaceholderTexto: 'Semestral',
  },
  'clinica-veterinaria': {
    e1Titulo: 'Atención de citas',
    e1Historia: 'La clínica atiende las citas del día. Cada cita consume 15 mililitros de anestesia del stock.',
    e1RecursoLabel: 'Anestesia disponible (ml)', e1CantidadLabel: 'Cantidad de citas',
    e1Item: 'Cita', e1Ok: 'atendida', e1Fallo: 'anestesia insuficiente',
    e1ResumenOk: 'Atendidas', e1ResumenFallo: 'Pospuestas', e1ResumenResto: 'Anestesia restante',
    e2Titulo: 'Evaluación de pacientes',
    e2Historia: 'La clínica evalúa a sus pacientes según su temperatura, su movilidad y su apetito (sobre 100).',
    e2Entidad: 'Paciente', e2EntidadPlural: 'pacientes',
    e2Campos: ['temperatura', 'movilidad', 'apetito'], e2Labels: ['Temperatura', 'Movilidad', 'Apetito'],
    e2Datos: [['Firulais', 100, 75, 95], ['Michi', 70, 50, 75], ['Bruno', 85, 80, 90],
              ['Kiara', 95, 70, 80], ['Simón', 40, 35, 45]],
    e2Clases: ['Estable', 'En observación', 'Crítico'],
    e3Titulo: 'CRUD de mascotas',
    e3Entidad: 'mascota', e3EntidadPlural: 'mascotas',
    e3CampoTexto: 'especie', e3CampoTextoLabel: 'Especie',
    e3CampoNum: 'vacunacion', e3CampoNumLabel: 'Vacunación (0-100)',
    e3Datos: [[1, 'Firulais', 'Perro', 90], [2, 'Michi', 'Gato', 55], [3, 'Bruno', 'Perro', 75]],
    e3PlaceholderNombre: 'Kiara', e3PlaceholderTexto: 'Conejo',
  },
  'taller-mecanico': {
    e1Titulo: 'Recepción de vehículos',
    e1Historia: 'El taller recibe los vehículos del día. Cada recepción consume 15 litros de aceite del tanque.',
    e1RecursoLabel: 'Aceite disponible (litros)', e1CantidadLabel: 'Cantidad de recepciones',
    e1Item: 'Recepción', e1Ok: 'ingresada', e1Fallo: 'aceite insuficiente',
    e1ResumenOk: 'Ingresadas', e1ResumenFallo: 'Rechazadas', e1ResumenResto: 'Aceite restante',
    e2Titulo: 'Evaluación de mecánicos',
    e2Historia: 'El taller evalúa a sus mecánicos según su puntualidad, su calidad de trabajo y su eficiencia (sobre 100).',
    e2Entidad: 'Mecánico', e2EntidadPlural: 'mecánicos',
    e2Campos: ['puntualidad', 'calidad', 'eficiencia'], e2Labels: ['Puntualidad', 'Calidad', 'Eficiencia'],
    e2Datos: [['Pedro', 100, 75, 95], ['Ana', 70, 50, 75], ['Luis', 85, 80, 90],
              ['Marta', 95, 70, 80], ['Iván', 40, 35, 45]],
    e2Clases: ['Destacado', 'Requiere capacitación', 'Bajo rendimiento'],
    e3Titulo: 'CRUD de vehículos',
    e3Entidad: 'vehículo', e3EntidadPlural: 'vehículos',
    e3CampoTexto: 'modelo', e3CampoTextoLabel: 'Modelo',
    e3CampoNum: 'diagnostico', e3CampoNumLabel: 'Diagnóstico (0-100)',
    e3Datos: [[1, 'Sedán 1', 'Toyota', 90], [2, 'Camioneta', 'Ford', 55], [3, 'Hatchback', 'Kia', 75]],
    e3PlaceholderNombre: 'Sedán 2', e3PlaceholderTexto: 'Chevrolet',
  },
  'cafeteria': {
    e1Titulo: 'Preparación de pedidos',
    e1Historia: 'La cafetería prepara los pedidos del día. Cada pedido consume 15 gramos de café del stock.',
    e1RecursoLabel: 'Café disponible (gramos)', e1CantidadLabel: 'Cantidad de pedidos',
    e1Item: 'Pedido', e1Ok: 'preparado', e1Fallo: 'café insuficiente',
    e1ResumenOk: 'Preparados', e1ResumenFallo: 'Cancelados', e1ResumenResto: 'Café restante',
    e2Titulo: 'Evaluación de baristas',
    e2Historia: 'La cafetería evalúa a sus baristas según su rapidez, su presentación y su sabor (sobre 100).',
    e2Entidad: 'Barista', e2EntidadPlural: 'baristas',
    e2Campos: ['rapidez', 'presentacion', 'sabor'], e2Labels: ['Rapidez', 'Presentación', 'Sabor'],
    e2Datos: [['Sofía', 100, 75, 95], ['Diego', 70, 50, 75], ['Valentina', 85, 80, 90],
              ['Mateo', 95, 70, 80], ['Camila', 40, 35, 45]],
    e2Clases: ['Excelente', 'Requiere mejora', 'Insatisfactorio'],
    e3Titulo: 'CRUD de productos',
    e3Entidad: 'producto', e3EntidadPlural: 'productos',
    e3CampoTexto: 'categoria', e3CampoTextoLabel: 'Categoría',
    e3CampoNum: 'popularidad', e3CampoNumLabel: 'Popularidad (0-100)',
    e3Datos: [[1, 'Espresso', 'Café', 90], [2, 'Capuchino', 'Café', 55], [3, 'Croissant', 'Repostería', 75]],
    e3PlaceholderNombre: 'Latte', e3PlaceholderTexto: 'Café',
  },
  'puerto-maritimo': {
    e1Titulo: 'Descarga de contenedores',
    e1Historia: 'La grúa del puerto descarga contenedores. Cada descarga consume 15 minutos del turno de la grúa.',
    e1RecursoLabel: 'Minutos de turno disponibles', e1CantidadLabel: 'Cantidad de contenedores',
    e1Item: 'Contenedor', e1Ok: 'descargado', e1Fallo: 'turno insuficiente',
    e1ResumenOk: 'Descargados', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Minutos restantes',
    e2Titulo: 'Evaluación de grúas',
    e2Historia: 'El puerto evalúa sus grúas según el estado del motor, los cables y el sistema hidráulico (sobre 100).',
    e2Entidad: 'Grúa', e2EntidadPlural: 'grúas',
    e2Campos: ['motor', 'cables', 'hidraulico'], e2Labels: ['Motor', 'Cables', 'Hidráulico'],
    e2Datos: [['Grúa Norte', 100, 75, 95], ['Grúa Sur', 70, 50, 75], ['Grúa Pórtico', 85, 80, 90],
              ['Grúa Móvil', 95, 70, 80], ['Grúa Antigua', 40, 35, 45]],
    e2Clases: ['Operativa', 'Requiere mantenimiento', 'Fuera de servicio'],
    e3Titulo: 'CRUD de contenedores',
    e3Entidad: 'contenedor', e3EntidadPlural: 'contenedores',
    e3CampoTexto: 'destino', e3CampoTextoLabel: 'Destino',
    e3CampoNum: 'carga', e3CampoNumLabel: 'Carga (0-100)',
    e3Datos: [[1, 'MSKU-001', 'Guayaquil', 90], [2, 'TCLU-220', 'Manta', 55], [3, 'HLXU-310', 'Posorja', 75]],
    e3PlaceholderNombre: 'CMAU-404', e3PlaceholderTexto: 'Esmeraldas',
  },
  'granja-solar': {
    e1Titulo: 'Carga de baterías',
    e1Historia: 'La granja solar almacena su excedente en baterías. Cada batería cargada consume 15 kWh.',
    e1RecursoLabel: 'Excedente disponible (kWh)', e1CantidadLabel: 'Cantidad de baterías',
    e1Item: 'Batería', e1Ok: 'cargada', e1Fallo: 'energía insuficiente',
    e1ResumenOk: 'Cargadas', e1ResumenFallo: 'Sin cargar', e1ResumenResto: 'Excedente restante',
    e2Titulo: 'Evaluación de paneles',
    e2Historia: 'La granja evalúa sus paneles según su rendimiento, su limpieza y el estado del cableado (sobre 100).',
    e2Entidad: 'Panel', e2EntidadPlural: 'paneles',
    e2Campos: ['rendimiento', 'limpieza', 'cableado'], e2Labels: ['Rendimiento', 'Limpieza', 'Cableado'],
    e2Datos: [['Panel A1', 100, 75, 95], ['Panel A2', 70, 50, 75], ['Panel B1', 85, 80, 90],
              ['Panel B2', 95, 70, 80], ['Panel C1', 40, 35, 45]],
    e2Clases: ['En producción', 'Requiere limpieza', 'Fuera de línea'],
    e3Titulo: 'CRUD de paneles',
    e3Entidad: 'panel', e3EntidadPlural: 'paneles',
    e3CampoTexto: 'sector', e3CampoTextoLabel: 'Sector',
    e3CampoNum: 'rendimiento', e3CampoNumLabel: 'Rendimiento (0-100)',
    e3Datos: [[1, 'Panel A1', 'Norte', 90], [2, 'Panel B1', 'Centro', 55], [3, 'Panel C1', 'Sur', 75]],
    e3PlaceholderNombre: 'Panel A2', e3PlaceholderTexto: 'Este',
  },
  'editorial': {
    e1Titulo: 'Revisión de manuscritos',
    e1Historia: 'La editorial revisa los manuscritos recibidos. Cada revisión consume 15 horas del equipo editorial.',
    e1RecursoLabel: 'Horas disponibles del equipo', e1CantidadLabel: 'Cantidad de manuscritos',
    e1Item: 'Manuscrito', e1Ok: 'revisado', e1Fallo: 'horas insuficientes',
    e1ResumenOk: 'Revisados', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Horas restantes',
    e2Titulo: 'Evaluación de manuscritos',
    e2Historia: 'La editorial evalúa cada manuscrito según su redacción, su originalidad y su potencial de mercado (sobre 100).',
    e2Entidad: 'Manuscrito', e2EntidadPlural: 'manuscritos',
    e2Campos: ['redaccion', 'originalidad', 'mercado'], e2Labels: ['Redacción', 'Originalidad', 'Mercado'],
    e2Datos: [['Cuentos del sur', 100, 75, 95], ['Memorias rotas', 70, 50, 75], ['Atlas menor', 85, 80, 90],
              ['La ruta azul', 95, 70, 80], ['Borrador final', 40, 35, 45]],
    e2Clases: ['Aprobado para publicar', 'Requiere correcciones', 'Rechazado'],
    e3Titulo: 'CRUD de manuscritos',
    e3Entidad: 'manuscrito', e3EntidadPlural: 'manuscritos',
    e3CampoTexto: 'genero', e3CampoTextoLabel: 'Género',
    e3CampoNum: 'avance', e3CampoNumLabel: 'Avance (0-100)',
    e3Datos: [[1, 'Cuentos del sur', 'Narrativa', 90], [2, 'Atlas menor', 'Ensayo', 55], [3, 'La ruta azul', 'Novela', 75]],
    e3PlaceholderNombre: 'Memorias rotas', e3PlaceholderTexto: 'Poesía',
  },
  'orquesta-sinfonica': {
    e1Titulo: 'Programación de ensayos',
    e1Historia: 'La orquesta programa los ensayos de la temporada. Cada ensayo consume 15 horas de sala.',
    e1RecursoLabel: 'Horas de sala disponibles', e1CantidadLabel: 'Cantidad de ensayos',
    e1Item: 'Ensayo', e1Ok: 'programado', e1Fallo: 'sala insuficiente',
    e1ResumenOk: 'Programados', e1ResumenFallo: 'Cancelados', e1ResumenResto: 'Horas restantes',
    e2Titulo: 'Evaluación de instrumentos',
    e2Historia: 'La orquesta evalúa sus instrumentos según su afinación, su estado de conservación y su sonoridad (sobre 100).',
    e2Entidad: 'Instrumento', e2EntidadPlural: 'instrumentos',
    e2Campos: ['afinacion', 'conservacion', 'sonoridad'], e2Labels: ['Afinación', 'Conservación', 'Sonoridad'],
    e2Datos: [['Violín 1', 100, 75, 95], ['Viola 2', 70, 50, 75], ['Chelo 1', 85, 80, 90],
              ['Contrabajo', 95, 70, 80], ['Trompeta antigua', 40, 35, 45]],
    e2Clases: ['Listo para concierto', 'Requiere ajuste', 'Fuera de uso'],
    e3Titulo: 'CRUD de instrumentos',
    e3Entidad: 'instrumento', e3EntidadPlural: 'instrumentos',
    e3CampoTexto: 'seccion', e3CampoTextoLabel: 'Sección',
    e3CampoNum: 'afinacion', e3CampoNumLabel: 'Afinación (0-100)',
    e3Datos: [[1, 'Violín 1', 'Cuerdas', 90], [2, 'Trompeta 2', 'Metales', 55], [3, 'Chelo 1', 'Cuerdas', 75]],
    e3PlaceholderNombre: 'Viola 3', e3PlaceholderTexto: 'Maderas',
  },
  'centro-de-reciclaje': {
    e1Titulo: 'Procesamiento de lotes',
    e1Historia: 'El centro procesa los lotes de material recibidos. Cada lote procesado consume 15 litros de agua de lavado.',
    e1RecursoLabel: 'Agua disponible (litros)', e1CantidadLabel: 'Cantidad de lotes',
    e1Item: 'Lote', e1Ok: 'procesado', e1Fallo: 'agua insuficiente',
    e1ResumenOk: 'Procesados', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Agua restante',
    e2Titulo: 'Evaluación de máquinas',
    e2Historia: 'El centro evalúa sus máquinas según el estado del motor, los filtros y la banda transportadora (sobre 100).',
    e2Entidad: 'Máquina', e2EntidadPlural: 'máquinas',
    e2Campos: ['motor', 'filtros', 'banda'], e2Labels: ['Motor', 'Filtros', 'Banda'],
    e2Datos: [['Trituradora', 100, 75, 95], ['Compactadora', 70, 50, 75], ['Separadora', 85, 80, 90],
              ['Lavadora', 95, 70, 80], ['Banda antigua', 40, 35, 45]],
    e2Clases: ['En servicio', 'Requiere revisión', 'Detenida'],
    e3Titulo: 'CRUD de lotes',
    e3Entidad: 'lote', e3EntidadPlural: 'lotes',
    e3CampoTexto: 'material', e3CampoTextoLabel: 'Material',
    e3CampoNum: 'pureza', e3CampoNumLabel: 'Pureza (0-100)',
    e3Datos: [[1, 'L-001', 'Plástico', 90], [2, 'L-002', 'Vidrio', 55], [3, 'L-003', 'Cartón', 75]],
    e3PlaceholderNombre: 'L-004', e3PlaceholderTexto: 'Metal',
  },
  'estacion-meteorologica': {
    e1Titulo: 'Transmisión de reportes',
    e1Historia: 'La estación transmite sus reportes por enlace satelital. Cada reporte consume 15 megabytes del plan de datos.',
    e1RecursoLabel: 'Datos disponibles (MB)', e1CantidadLabel: 'Cantidad de reportes',
    e1Item: 'Reporte', e1Ok: 'transmitido', e1Fallo: 'datos insuficientes',
    e1ResumenOk: 'Transmitidos', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Datos restantes',
    e2Titulo: 'Evaluación de sensores',
    e2Historia: 'La estación evalúa sus sensores según su precisión, su calibración y su cobertura (sobre 100).',
    e2Entidad: 'Sensor', e2EntidadPlural: 'sensores',
    e2Campos: ['precision', 'calibracion', 'cobertura'], e2Labels: ['Precisión', 'Calibración', 'Cobertura'],
    e2Datos: [['Termómetro', 100, 75, 95], ['Pluviómetro', 70, 50, 75], ['Anemómetro', 85, 80, 90],
              ['Barómetro', 95, 70, 80], ['Higrómetro antiguo', 40, 35, 45]],
    e2Clases: ['Confiable', 'Requiere calibración', 'Fuera de servicio'],
    e3Titulo: 'CRUD de sensores',
    e3Entidad: 'sensor', e3EntidadPlural: 'sensores',
    e3CampoTexto: 'ubicacion', e3CampoTextoLabel: 'Ubicación',
    e3CampoNum: 'precision', e3CampoNumLabel: 'Precisión (0-100)',
    e3Datos: [[1, 'Termómetro', 'Cumbre', 90], [2, 'Pluviómetro', 'Valle', 55], [3, 'Anemómetro', 'Ladera', 75]],
    e3PlaceholderNombre: 'Barómetro', e3PlaceholderTexto: 'Mirador',
  },
  'planta-embotelladora': {
    e1Titulo: 'Llenado de lotes',
    e1Historia: 'La planta llena los lotes del día. Cada lote llenado consume 15 litros de concentrado.',
    e1RecursoLabel: 'Concentrado disponible (litros)', e1CantidadLabel: 'Cantidad de lotes',
    e1Item: 'Lote', e1Ok: 'llenado', e1Fallo: 'concentrado insuficiente',
    e1ResumenOk: 'Llenados', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Concentrado restante',
    e2Titulo: 'Evaluación de líneas de producción',
    e2Historia: 'La planta evalúa sus líneas según el envasado, el etiquetado y el sellado (sobre 100).',
    e2Entidad: 'Línea', e2EntidadPlural: 'líneas',
    e2Campos: ['envasado', 'etiquetado', 'sellado'], e2Labels: ['Envasado', 'Etiquetado', 'Sellado'],
    e2Datos: [['Línea 1', 100, 75, 95], ['Línea 2', 70, 50, 75], ['Línea 3', 85, 80, 90],
              ['Línea 4', 95, 70, 80], ['Línea antigua', 40, 35, 45]],
    e2Clases: ['En producción', 'Requiere ajuste', 'Detenida'],
    e3Titulo: 'CRUD de bebidas',
    e3Entidad: 'bebida', e3EntidadPlural: 'bebidas',
    e3CampoTexto: 'sabor', e3CampoTextoLabel: 'Sabor',
    e3CampoNum: 'stock', e3CampoNumLabel: 'Stock (0-100)',
    e3Datos: [[1, 'Agua Mineral', 'Sin sabor', 90], [2, 'Limonada', 'Cítrico', 55], [3, 'Cola', 'Caramelo', 75]],
    e3PlaceholderNombre: 'Naranjada', e3PlaceholderTexto: 'Cítrico',
  },
  'archivo-historico': {
    e1Titulo: 'Digitalización de documentos',
    e1Historia: 'El archivo digitaliza sus documentos. Cada documento consume 15 minutos del escáner.',
    e1RecursoLabel: 'Minutos de escáner disponibles', e1CantidadLabel: 'Cantidad de documentos',
    e1Item: 'Documento', e1Ok: 'digitalizado', e1Fallo: 'tiempo insuficiente',
    e1ResumenOk: 'Digitalizados', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Minutos restantes',
    e2Titulo: 'Evaluación de fondos documentales',
    e2Historia: 'El archivo evalúa sus fondos según su conservación, su legibilidad y su catalogación (sobre 100).',
    e2Entidad: 'Fondo', e2EntidadPlural: 'fondos',
    e2Campos: ['conservacion', 'legibilidad', 'catalogacion'],
    e2Labels: ['Conservación', 'Legibilidad', 'Catalogación'],
    e2Datos: [['Actas 1920', 100, 75, 95], ['Cartas 1890', 70, 50, 75], ['Planos 1950', 85, 80, 90],
              ['Fotos 1930', 95, 70, 80], ['Libro deteriorado', 40, 35, 45]],
    e2Clases: ['Disponible al público', 'Requiere restauración', 'En reserva'],
    e3Titulo: 'CRUD de documentos',
    e3Entidad: 'documento', e3EntidadPlural: 'documentos',
    e3CampoTexto: 'fondo', e3CampoTextoLabel: 'Fondo',
    e3CampoNum: 'conservacion', e3CampoNumLabel: 'Conservación (0-100)',
    e3Datos: [[1, 'Actas 1920', 'Municipal', 90], [2, 'Cartas 1890', 'Privado', 55], [3, 'Planos 1950', 'Obras', 75]],
    e3PlaceholderNombre: 'Fotos 1930', e3PlaceholderTexto: 'Prensa',
  },
  'observatorio-astronomico': {
    e1Titulo: 'Sesiones de observación',
    e1Historia: 'El observatorio programa sus sesiones nocturnas. Cada sesión consume 15 minutos de cielo despejado.',
    e1RecursoLabel: 'Minutos de cielo despejado', e1CantidadLabel: 'Cantidad de sesiones',
    e1Item: 'Sesión', e1Ok: 'realizada', e1Fallo: 'cielo insuficiente',
    e1ResumenOk: 'Realizadas', e1ResumenFallo: 'Canceladas', e1ResumenResto: 'Minutos restantes',
    e2Titulo: 'Evaluación de telescopios',
    e2Historia: 'El observatorio evalúa sus telescopios según su óptica, su montura y su sistema de seguimiento (sobre 100).',
    e2Entidad: 'Telescopio', e2EntidadPlural: 'telescopios',
    e2Campos: ['optica', 'montura', 'seguimiento'], e2Labels: ['Óptica', 'Montura', 'Seguimiento'],
    e2Datos: [['Refractor 1', 100, 75, 95], ['Reflector 2', 70, 50, 75], ['Catadióptrico', 85, 80, 90],
              ['Solar', 95, 70, 80], ['Refractor antiguo', 40, 35, 45]],
    e2Clases: ['Listo para observar', 'Requiere ajuste', 'Fuera de uso'],
    e3Titulo: 'CRUD de telescopios',
    e3Entidad: 'telescopio', e3EntidadPlural: 'telescopios',
    e3CampoTexto: 'cupula', e3CampoTextoLabel: 'Cúpula',
    e3CampoNum: 'optica', e3CampoNumLabel: 'Óptica (0-100)',
    e3Datos: [[1, 'Refractor 1', 'Cúpula Norte', 90], [2, 'Reflector 2', 'Cúpula Sur', 55], [3, 'Solar', 'Terraza', 75]],
    e3PlaceholderNombre: 'Catadióptrico', e3PlaceholderTexto: 'Cúpula Este',
  },
  'apiario': {
    e1Titulo: 'Revisión de colmenas',
    e1Historia: 'El apicultor revisa las colmenas del apiario. Cada revisión consume 15 minutos de su jornada.',
    e1RecursoLabel: 'Minutos de jornada disponibles', e1CantidadLabel: 'Cantidad de colmenas',
    e1Item: 'Colmena', e1Ok: 'revisada', e1Fallo: 'jornada insuficiente',
    e1ResumenOk: 'Revisadas', e1ResumenFallo: 'Pendientes', e1ResumenResto: 'Minutos restantes',
    e2Titulo: 'Evaluación de colmenas',
    e2Historia: 'El apiario evalúa sus colmenas según su población, su sanidad y su producción (sobre 100).',
    e2Entidad: 'Colmena', e2EntidadPlural: 'colmenas',
    e2Campos: ['poblacion', 'sanidad', 'produccion'], e2Labels: ['Población', 'Sanidad', 'Producción'],
    e2Datos: [['Colmena A1', 100, 75, 95], ['Colmena A2', 70, 50, 75], ['Colmena B1', 85, 80, 90],
              ['Colmena B2', 95, 70, 80], ['Colmena C1', 40, 35, 45]],
    e2Clases: ['Productiva', 'Requiere atención', 'En recuperación'],
    e3Titulo: 'CRUD de colmenas',
    e3Entidad: 'colmena', e3EntidadPlural: 'colmenas',
    e3CampoTexto: 'zona', e3CampoTextoLabel: 'Zona',
    e3CampoNum: 'produccion', e3CampoNumLabel: 'Producción (0-100)',
    e3Datos: [[1, 'Colmena A1', 'Norte', 90], [2, 'Colmena B1', 'Centro', 55], [3, 'Colmena C1', 'Sur', 75]],
    e3PlaceholderNombre: 'Colmena A2', e3PlaceholderTexto: 'Este',
  },
};

function slug(texto: string): string {
  return texto
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
}

const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Nombre del campo numérico sin la aclaración del rango: "Salud (0-100)" → "Salud". */
const corto = (label: string) => label.split(' (')[0];

export function buildJsDomCrudExamFiles(version: ExamVersion) {
  const t = TEMAS[slug(version.theme_name)] ?? TEMAS['refugio-de-animales'];
  const Plural = cap(t.e3EntidadPlural);
  const Entidad = cap(t.e3Entidad);

  // El orden de los ejercicios es CRUD (5 pts) → simulación (2.5) → tabla (2.5). Los prefijos de
  // ids y variables son semánticos (`crud`, `sim`, `tab`) y no el número de ejercicio, para que
  // reordenar el examen no obligue a renombrar nada.
  const indexHtml = [
    '<!DOCTYPE html>',
    '<html lang="es">',
    '<head>',
    '  <meta charset="UTF-8">',
    `  <title>Examen JavaScript — ${version.theme_name}</title>`,
    '  <link rel="stylesheet" href="estilos.css">',
    '</head>',
    '<body>',
    `  <h1>Examen de JavaScript — ${version.theme_name}</h1>`,
    '',
    '  <nav class="menu">',
    '    <button onclick="mostrarSeccion(\'inicio\')">Inicio</button>',
    '    <button onclick="mostrarSeccion(\'ejercicio1\')">Ejercicio 1</button>',
    '    <button onclick="mostrarSeccion(\'ejercicio2\')">Ejercicio 2</button>',
    '    <button onclick="mostrarSeccion(\'ejercicio3\')">Ejercicio 3</button>',
    '  </nav>',
    '',
    '  <section id="seccion-inicio" class="seccion">',
    '    <h2>Instrucciones</h2>',
    '    <p>Usa el menú de arriba para moverte entre los tres ejercicios.</p>',
    '    <p>El HTML y el CSS ya están completos: <b>no hay que tocarlos</b>. Tu trabajo va en los',
    '       tres archivos de la carpeta <code>src/</code>, uno por ejercicio.</p>',
    '    <p>El enunciado completo está en <code>ENUNCIADO.pdf</code>.</p>',
    `    <p>Ejercicio 1: ${t.e3Titulo} (5 pts) · Ejercicio 2: ${t.e1Titulo} (2.5 pts) ·`,
    `       Ejercicio 3: ${t.e2Titulo} (2.5 pts)</p>`,
    '  </section>',
    '',
    '  <section id="seccion-ejercicio1" class="seccion" hidden>',
    `    <h2>Ejercicio 1: ${t.e3Titulo}</h2>`,
    '    <form id="crud-formulario">',
    `      <h3 id="crud-titulo">Nueva ${t.e3Entidad}</h3>`,
    '      <label for="crud-nombre">Nombre:</label>',
    `      <input type="text" id="crud-nombre" placeholder="${t.e3PlaceholderNombre}">`,
    `      <label for="crud-campoTexto">${t.e3CampoTextoLabel}:</label>`,
    `      <input type="text" id="crud-campoTexto" placeholder="${t.e3PlaceholderTexto}">`,
    `      <label for="crud-campoNumero">${t.e3CampoNumLabel}:</label>`,
    '      <input type="number" id="crud-campoNumero" min="0" max="100">',
    '      <div class="acciones-formulario">',
    '        <button type="submit" id="crud-guardar">Guardar</button>',
    '        <button type="button" id="crud-cancelar">Cancelar</button>',
    '      </div>',
    '    </form>',
    '    <p id="crud-mensaje"></p>',
    '    <div id="crud-contenedor"></div>',
    '    <p id="crud-cantidad"></p>',
    '  </section>',
    '',
    '  <section id="seccion-ejercicio2" class="seccion" hidden>',
    `    <h2>Ejercicio 2: ${t.e1Titulo}</h2>`,
    `    <p>${t.e1Historia}</p>`,
    `    <label for="sim-recurso">${t.e1RecursoLabel}:</label>`,
    '    <input type="number" id="sim-recurso">',
    `    <label for="sim-cantidad">${t.e1CantidadLabel}:</label>`,
    '    <input type="number" id="sim-cantidad">',
    '    <button id="sim-simular">Simular</button>',
    '    <div id="sim-resultado"></div>',
    '    <h3 id="sim-resumen"></h3>',
    '  </section>',
    '',
    '  <section id="seccion-ejercicio3" class="seccion" hidden>',
    `    <h2>Ejercicio 3: ${t.e2Titulo}</h2>`,
    `    <p>${t.e2Historia}</p>`,
    `    <button id="tab-evaluar">Evaluar ${t.e2EntidadPlural}</button>`,
    '    <table>',
    '      <thead><tr>',
    `        <th>${t.e2Entidad}</th>`,
    ...t.e2Labels.map((l) => `        <th>${l}</th>`),
    '        <th>Promedio</th><th>Clasificación</th>',
    '      </tr></thead>',
    '      <tbody id="tab-cuerpo"></tbody>',
    '    </table>',
    '    <h3 id="tab-resumen"></h3>',
    '  </section>',
    '',
    '  <script src="nav.js"></script>',
    '  <script src="src/ejercicio-1.js"></script>',
    '  <script src="src/ejercicio-2.js"></script>',
    '  <script src="src/ejercicio-3.js"></script>',
    '</body>',
    '</html>',
    '',
  ].join('\n');

  const navJs = [
    '// Cambia de ejercicio mostrando y ocultando secciones. No hay que modificarlo.',
    'function mostrarSeccion(id) {',
    "  document.querySelectorAll('.seccion').forEach(function (s) { s.hidden = true; });",
    "  document.getElementById('seccion-' + id).hidden = false;",
    '}',
    '',
  ].join('\n');

  const estilosCss = [
    '* { box-sizing: border-box; }',
    'body { font-family: Arial, Helvetica, sans-serif; max-width: 820px; margin: 24px auto;',
    '       padding: 0 16px; color: #1a1a1a; background: #f7f8fa; }',
    'h1 { font-size: 22px; color: #2b4a7d; border-bottom: 2px solid #4a6fa5; padding-bottom: 8px; }',
    'h2 { font-size: 18px; color: #2b4a7d; }',
    'code { background: #e8eef7; padding: 1px 4px; border-radius: 3px; }',
    '.menu { display: flex; gap: 8px; margin: 16px 0 20px; flex-wrap: wrap; }',
    'label { display: block; margin-top: 12px; font-weight: bold; font-size: 14px; }',
    'input { width: 100%; padding: 8px; margin-top: 4px; border: 1px solid #c6d0de;',
    '        border-radius: 4px; font-size: 14px; }',
    'button { margin-top: 14px; padding: 9px 16px; border: 0; border-radius: 4px;',
    '         background: #4a6fa5; color: #fff; font-size: 14px; cursor: pointer; }',
    'button:hover { filter: brightness(0.92); }',
    '#sim-resultado p { margin: 4px 0; padding: 6px 10px; background: #fff; border-radius: 4px;',
    '                   border-left: 4px solid #c6d0de; }',
    '#sim-resumen, #tab-resumen { margin-top: 16px; padding: 10px 12px; background: #e8eef7;',
    '                             border-radius: 4px; font-size: 15px; }',
    'table { width: 100%; border-collapse: collapse; margin-top: 16px; background: #fff; font-size: 14px; }',
    'th, td { border: 1px solid #c6d0de; padding: 8px 10px; text-align: left; }',
    'th { background: #e8eef7; }',
    '#crud-formulario { background: #fff; padding: 16px; border: 1px solid #c6d0de; border-radius: 6px; }',
    '.acciones-formulario { display: flex; gap: 10px; }',
    '#crud-cancelar { background: #8894a6; }',
    '#crud-contenedor { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr));',
    '                   gap: 12px; margin-top: 18px; }',
    '.tarjeta { background: #fff; border: 1px solid #c6d0de; border-left: 4px solid #4a6fa5;',
    '           border-radius: 6px; padding: 12px 14px; }',
    '.tarjeta h3 { margin: 0 0 6px; font-size: 16px; color: #2b4a7d; }',
    '.tarjeta p { margin: 2px 0; font-size: 13px; }',
    '.acciones { display: flex; gap: 8px; margin-top: 10px; }',
    '.acciones button { margin-top: 0; padding: 6px 12px; font-size: 13px; }',
    '.editar { background: #c98a1b; }',
    '.eliminar { background: #b3392f; }',
    '#crud-cantidad { margin-top: 14px; font-size: 14px; color: #555; }',
    '#crud-mensaje { margin-top: 10px; font-size: 14px; color: #b3392f; min-height: 18px; }',
    '',
  ].join('\n');

  // ── Ejercicio 1 (5 pts): CRUD. El render viene hecho; el alumno escribe el resto. ──
  const arregloCrud = t.e3Datos
    .map(([id, nombre, texto, numero]) =>
      `  { id: ${id}, nombre: "${nombre}", ${t.e3CampoTexto}: "${texto}", ${t.e3CampoNum}: ${numero} }`)
    .join(',\n');

  const ejercicio1Js = [
    `// Ejercicio 1 (5 pts): ${t.e3Titulo}`,
    '//',
    `// La función mostrar${Plural}() ya está escrita: pinta la lista completa y deja listos los`,
    '// botones Editar y Eliminar de cada tarjeta. Tú escribes el CRUD que falta. El formulario',
    '// del HTML todavía no tiene NADA asociado.',
    '',
    'let crudDatos = [',
    arregloCrud,
    '];',
    '',
    'let crudSiguienteId = 4;',
    'let crudIdEditando = null;',
    '',
    '// ELEMENTOS DEL DOM',
    'const crudFormulario = document.getElementById("crud-formulario");',
    'const crudNombre = document.getElementById("crud-nombre");',
    'const crudCampoTexto = document.getElementById("crud-campoTexto");',
    'const crudCampoNumero = document.getElementById("crud-campoNumero");',
    'const crudCancelar = document.getElementById("crud-cancelar");',
    'const crudTitulo = document.getElementById("crud-titulo");',
    'const crudContenedor = document.getElementById("crud-contenedor");',
    'const crudMensaje = document.getElementById("crud-mensaje");',
    'const crudCantidad = document.getElementById("crud-cantidad");',
    '',
    `// READ: MOSTRAR ${t.e3EntidadPlural.toUpperCase()} — ya resuelto, no hay que modificarlo`,
    `function mostrar${Plural}() {`,
    '',
    '    crudContenedor.replaceChildren();',
    '',
    `    crudDatos.forEach(function (${t.e3Entidad}) {`,
    '',
    '        const tarjeta = document.createElement("div");',
    '        tarjeta.classList.add("tarjeta");',
    '',
    '        const titulo = document.createElement("h3");',
    `        titulo.textContent = ${t.e3Entidad}.nombre;`,
    '',
    '        const parrafoTexto = document.createElement("p");',
    '        parrafoTexto.textContent =',
    `            "${t.e3CampoTextoLabel}: " + ${t.e3Entidad}.${t.e3CampoTexto};`,
    '',
    '        const parrafoNumero = document.createElement("p");',
    '        parrafoNumero.textContent =',
    `            "${corto(t.e3CampoNumLabel)}: " + ${t.e3Entidad}.${t.e3CampoNum};`,
    '',
    '        const acciones = document.createElement("div");',
    '        acciones.classList.add("acciones");',
    '',
    '        const botonEditar = document.createElement("button");',
    '        botonEditar.textContent = "Editar";',
    '        botonEditar.classList.add("editar");',
    '',
    '        botonEditar.addEventListener("click", function () {',
    `            editar${Entidad}(${t.e3Entidad}.id);`,
    '        });',
    '',
    '        const botonEliminar = document.createElement("button");',
    '        botonEliminar.textContent = "Eliminar";',
    '        botonEliminar.classList.add("eliminar");',
    '',
    '        botonEliminar.addEventListener("click", function () {',
    `            eliminar${Entidad}(${t.e3Entidad}.id);`,
    '        });',
    '',
    '        acciones.append(botonEditar, botonEliminar);',
    '        tarjeta.append(titulo, parrafoTexto, parrafoNumero, acciones);',
    '        crudContenedor.appendChild(tarjeta);',
    '',
    '    });',
    '',
    `    crudCantidad.textContent = "Total: " + crudDatos.length + " ${t.e3EntidadPlural}";`,
    '',
    '}',
    '',
    '// ─── A PARTIR DE AQUÍ TE TOCA A TI ─────────────────────────────────────────',
    '',
    '// TODO 1 — CREATE y UPDATE: escucha el "submit" de crudFormulario (con preventDefault).',
    `//   Valida que el nombre y la ${t.e3CampoTexto} no estén vacíos y que el número esté entre`,
    '//   0 y 100; si algo falla, muéstralo en crudMensaje y no guardes. Si crudIdEditando es null,',
    '//   agrega un objeto nuevo usando crudSiguienteId y después auméntalo; si no, actualiza el',
    `//   que tenga ese id SIN cambiar su id. Al terminar, limpia el formulario y llama a mostrar${Plural}().`,
    '',
    `// TODO 2 — editar${Entidad}(id): busca el elemento, carga sus datos en los inputs, guarda su`,
    `//   id en crudIdEditando y cambia crudTitulo a "Editando ${t.e3Entidad}".`,
    `function editar${Entidad}(id) {`,
    '',
    '}',
    '',
    `// TODO 3 — eliminar${Entidad}(id): pide confirmación con confirm(). Si acepta, quita ese`,
    '//   elemento del arreglo y vuelve a mostrar la lista.',
    `function eliminar${Entidad}(id) {`,
    '',
    '}',
    '',
    '// TODO 4 — Cancelar: limpia el formulario, pone crudIdEditando en null y devuelve el título',
    `//   a "Nueva ${t.e3Entidad}".`,
    '',
    `mostrar${Plural}();`,
    '',
  ].join('\n');

  // ── Ejercicio 2 (2.5 pts): condicionales + ciclo for sobre el DOM ──
  const ejercicio2Js = [
    `// Ejercicio 2 (2.5 pts): ${t.e1Titulo}`,
    `// ${t.e1Historia}`,
    '//',
    '// Los elementos del DOM ya están tomados. Te toca escribir la lógica.',
    '',
    'const simRecurso = document.getElementById("sim-recurso");',
    'const simCantidad = document.getElementById("sim-cantidad");',
    'const simSimular = document.getElementById("sim-simular");',
    'const simResultado = document.getElementById("sim-resultado");',
    'const simResumen = document.getElementById("sim-resumen");',
    '',
    '// TODO 1: escucha el clic de simSimular.',
    '// TODO 2: lee los dos valores con Number() y limpia lo anterior',
    '//         (simResultado.replaceChildren() y simResumen.textContent = "").',
    '// TODO 3: valida que ambos sean enteros positivos. Si no lo son, escribe',
    '//         "Ingrese enteros positivos" en simResumen y corta con return.',
    '// TODO 4: recorre con un ciclo for. En cada vuelta, si quedan 15 unidades o más,',
    '//         descuéntalas y cuenta un acierto; si no, cuenta un fallo. Crea un <p>',
    '//         con createElement y agrégalo a simResultado: verde si se logra, rojo si no.',
    '// TODO 5: al terminar, escribe en simResumen los tres totales.',
    '',
  ].join('\n');

  // ── Ejercicio 3 (2.5 pts): arreglo de objetos + tabla dinámica ──
  const arregloTabla = t.e2Datos
    .map(([nombre, a, b, c]) =>
      `  { nombre: "${nombre}", ${t.e2Campos[0]}: ${a},\n` +
      `    ${t.e2Campos[1]}: ${b}, ${t.e2Campos[2]}: ${c} }`)
    .join(',\n');

  const ejercicio3Js = [
    `// Ejercicio 3 (2.5 pts): ${t.e2Titulo}`,
    `// ${t.e2Historia}`,
    '//',
    `// Criterios: promedio >= 80 → "${t.e2Clases[0]}" (verde);`,
    `//            promedio >= 60 y < 80 → "${t.e2Clases[1]}" (naranja);`,
    `//            promedio < 60 → "${t.e2Clases[2]}" (rojo).`,
    '',
    'const tabDatos = [',
    arregloTabla,
    '];',
    '',
    'const tabEvaluar = document.getElementById("tab-evaluar");',
    'const tabCuerpo = document.getElementById("tab-cuerpo");',
    'const tabResumen = document.getElementById("tab-resumen");',
    '',
    '// TODO 1: escucha el clic de tabEvaluar y limpia la tabla con tabCuerpo.replaceChildren().',
    '// TODO 2: recorre tabDatos con un ciclo for y calcula el promedio de los tres valores.',
    '// TODO 3: clasifica según los criterios de arriba y lleva un contador por clasificación.',
    '// TODO 4: por cada elemento crea un <tr> y, dentro, un <td> por columna (nombre, los tres',
    '//         valores, el promedio con toFixed(2) y la clasificación en su color y en negrita).',
    '// TODO 5: al terminar, escribe en tabResumen los totales de cada clasificación.',
    '',
  ].join('\n');

  const archivos: {
    name: string; path: string; content: string; is_folder: boolean;
    file_type?: 'pdf'; external_url?: string;
  }[] = [];

  // El enunciado va como PDF dentro del proyecto, igual que en el examen de maquetación:
  // la variante trae la URL del archivo subido y el IDE lo abre en su visor.
  if (version.statement_type === 'pdf' && version.statement_pdf_url) {
    archivos.push({
      name: 'ENUNCIADO.pdf', path: '/ENUNCIADO.pdf', content: '', is_folder: false,
      file_type: 'pdf', external_url: version.statement_pdf_url,
    });
  }

  archivos.push(
    { name: 'index.html', path: '/index.html', content: indexHtml, is_folder: false },
    { name: 'estilos.css', path: '/estilos.css', content: estilosCss, is_folder: false },
    { name: 'nav.js', path: '/nav.js', content: navJs, is_folder: false },
    { name: 'src', path: '/src', content: '', is_folder: true },
    { name: 'ejercicio-1.js', path: '/src/ejercicio-1.js', content: ejercicio1Js, is_folder: false },
    { name: 'ejercicio-2.js', path: '/src/ejercicio-2.js', content: ejercicio2Js, is_folder: false },
    { name: 'ejercicio-3.js', path: '/src/ejercicio-3.js', content: ejercicio3Js, is_folder: false },
  );

  return archivos;
}

/** Los nombres de los cinco temas, en el orden en que se reparten por rotación. */
export const JS_DOM_CRUD_TEMAS = [
  'Estación de Bomberos', 'Refugio de Animales', 'Museo', 'Aerolínea', 'Laboratorio',
];

/** Segundo set de 5 temas para la misma plantilla (mismo andamiaje y las mismas tres
 *  consignas, solo cambia el vocabulario/contexto) — para tener una variante adicional sin
 *  repetir temas con alumnos que ya rindieron la primera. */
export const JS_DOM_CRUD_V2_TEMAS = [
  'Biblioteca', 'Gimnasio', 'Clínica Veterinaria', 'Taller Mecánico', 'Cafetería',
];

/** Tercer set de 5 temas, mismo andamiaje y mismas tres consignas. Los temas no se repiten con
 *  los de las tandas anteriores para que un alumno que ya rindió no reciba un enunciado conocido. */
/** La tabla de temas, expuesta para las herramientas que generan los enunciados en PDF a
 *  partir de los mismos datos con que se arma el andamiaje, sin mantener una copia aparte. */
export const JS_DOM_CRUD_TEMAS_DATA = TEMAS;

export const JS_DOM_CRUD_V3_TEMAS = [
  'Puerto Marítimo', 'Granja Solar', 'Editorial', 'Orquesta Sinfónica', 'Centro de Reciclaje',
];

/** Cuarto set de 5 temas, mismo andamiaje y mismas tres consignas. */
export const JS_DOM_CRUD_V4_TEMAS = [
  'Estación Meteorológica', 'Planta Embotelladora', 'Archivo Histórico',
  'Observatorio Astronómico', 'Apiario',
];

/**
 * Las tres consignas de una variante. Salen de la misma tabla `TEMAS` que genera el andamiaje,
 * así que el enunciado y los archivos del alumno no pueden desincronizarse.
 */
export function buildJsDomCrudQuestions(themeName: string): ExamQuestion[] {
  const t = TEMAS[slug(themeName)] ?? TEMAS['refugio-de-animales'];
  const Plural = cap(t.e3EntidadPlural);
  const Entidad = cap(t.e3Entidad);

  const preguntas: ExamQuestion[] = [
    {
      order: 2, points: 2.5, title: t.e1Titulo,
      statement:
        `${t.e1Historia} Resuélvelo en \`src/ejercicio-2.js\`. ` +
        'Al pulsar **Simular**, valida que los dos valores sean enteros positivos; si no lo son, ' +
        'muestra `Ingrese enteros positivos` en el resumen y no sigas. Después recorre con un ciclo ' +
        '`for`: en cada vuelta, si queda suficiente, descuenta las 15 unidades y cuenta un acierto; ' +
        'si no, cuenta un fallo. Crea un `<p>` por vuelta con `createElement`, en verde cuando se ' +
        `logra ("${t.e1Ok}") y en rojo cuando no ("${t.e1Fallo}"). Al terminar, escribe en el resumen ` +
        `"${t.e1ResumenOk}", "${t.e1ResumenFallo}" y "${t.e1ResumenResto}". ` +
        'Prueba con 80 y 7: deben salir 5 logrados, 2 fallidos y 5 unidades restantes. ' +
        'Debes usar: `addEventListener`, `Number()`, `Number.isInteger()`, un ciclo `for`, ' +
        '`createElement` y `appendChild`.',
    },
    {
      order: 3, points: 2.5, title: t.e2Titulo,
      statement:
        `${t.e2Historia} Resuélvelo en \`src/ejercicio-3.js\`, donde el arreglo ya está declarado. ` +
        'Al pulsar **Evaluar**, recorre el arreglo con un ciclo `for`, calcula el promedio de los tres ' +
        'valores y genera una fila de tabla por elemento con `createElement`. Clasifica según el ' +
        `promedio: "${t.e2Clases[0]}" si es mayor o igual a 80 (verde); "${t.e2Clases[1]}" si está ` +
        `entre 60 y 80 (naranja); "${t.e2Clases[2]}" si es menor que 60 (rojo). El promedio va con dos ` +
        'decimales (`toFixed(2)`) y la celda de la clasificación en su color y en negrita. Al final, ' +
        'escribe en el resumen cuántos hay de cada clasificación. ' +
        'Debes usar: un ciclo `for` sobre el arreglo, `if / else if / else`, `toFixed(2)`, ' +
        '`createElement` y `appendChild`.',
    },
    {
      order: 1, points: 5, title: t.e3Titulo,
      statement:
        `Administra las ${t.e3EntidadPlural} en \`src/ejercicio-1.js\`. Cada ${t.e3Entidad} tiene ` +
        `\`id\` único, \`nombre\`, \`${t.e3CampoTexto}\` (texto) y \`${t.e3CampoNum}\` (entero de 0 a 100). ` +
        `Ya están hechos el arreglo, los elementos del DOM y la función \`mostrar${Plural}()\`, que pinta ` +
        'la lista y deja funcionando los botones Editar y Eliminar de cada tarjeta: no la modifiques, ' +
        'llámala cada vez que cambien los datos. El formulario del HTML todavía no tiene nada asociado. ' +
        '(1) CREATE y UPDATE: escucha el `submit` del formulario con `preventDefault()`. Valida que el ' +
        `nombre y la ${t.e3CampoTexto} no estén vacíos y que el número esté entre 0 y 100; si algo falla, ` +
        'muéstralo en el mensaje y no guardes. Si `e3IdEditando` es `null`, agrega un objeto nuevo con ' +
        '`e3SiguienteId` y auméntalo después; si no, actualiza el que tenga ese id sin cambiar su `id`. ' +
        `(2) \`editar${Entidad}(id)\`: carga los datos en los inputs, guarda el id en \`crudIdEditando\` y ` +
        `cambia el título a "Editando ${t.e3Entidad}". (3) \`eliminar${Entidad}(id)\`: pide confirmación ` +
        'con `confirm()` y, si acepta, quita el elemento del arreglo y vuelve a mostrar la lista. ' +
        `(4) Cancelar: limpia el formulario, pone \`crudIdEditando\` en \`null\` y devuelve el título a ` +
        `"Nueva ${t.e3Entidad}". ` +
        'Debes usar: `addEventListener("submit", ...)` con `preventDefault()`, `push`, `find`, `filter` y `confirm`.',
    },
  ];
  return preguntas.sort((a, b) => a.order - b.order);
}
