import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import bcrypt from 'bcrypt';

import { ContentBlock }   from '../entities/content-block.entity';
import { Course }         from '../entities/course.entity';
import { CourseSection }  from '../entities/course-section.entity';
import { LessonPage }     from '../entities/lesson-page.entity';
import { Lesson }         from '../entities/lesson.entity';
import { Role }           from '../entities/role.entity';
import { User, UserStatus } from '../entities/user.entity';
import { VideoCourse }    from '../entities/video-course.entity';
import { VideoLesson }    from '../entities/video-lesson.entity';
import { VideoSection }   from '../entities/video-section.entity';
import { ContactInfo }    from '../entities/contact-info.entity';
import { ProfileItem, ProfileItemType } from '../entities/profile-item.entity';
import { Project, ProjectStatus } from '../entities/project.entity';
import { Resource, ResourceType } from '../entities/resource.entity';
import { PlaygroundTemplate } from '../entities/playground-template.entity';
import { ExamTemplate } from '../entities/exam-template.entity';
import { ExamVersion, ExamQuestion, StatementType } from '../entities/exam-version.entity';
import { JS_DOM_CRUD_TEMAS, JS_DOM_CRUD_V2_TEMAS, JS_DOM_CRUD_V3_TEMAS, JS_DOM_CRUD_V4_TEMAS, buildJsDomCrudQuestions } from '../modules/playground/js-dom-crud-exam';
import { LmsCourse, LmsCourseStatus } from '../entities/lms-course.entity';
import { LmsCourseUnit } from '../entities/lms-course-unit.entity';
import { LmsActivity } from '../entities/lms-activity.entity';
import { LmsQuizQuestion, LmsQuestionType } from '../entities/lms-quiz-question.entity';
import { LmsQuizOption } from '../entities/lms-quiz-option.entity';
import { LmsEnrollment, LmsEnrollmentStatus } from '../entities/lms-enrollment.entity';

/** URL pública del backend, usada en las plantillas seed que hacen fetch a la API de
 *  práctica. Se toma de `API_URL`; si no está definida, se infiere del origin de
 *  `GOOGLE_CALLBACK_URL` (ya configurado en todos los entornos). */
function resolveApiUrl(): string {
  if (process.env.API_URL) return process.env.API_URL.trim();
  try {
    return new URL(process.env.GOOGLE_CALLBACK_URL ?? '').origin;
  } catch {
    return '';
  }
}

/** Una variante temática del examen de Kotlin. Las 4 consignas son siempre las mismas (misma
 *  estructura exigida y los mismos números, para que las 5 variantes pesen igual); lo único que
 *  cambia es el negocio, así que cada variante se declara como una fila de datos y los enunciados
 *  salen de `buildKotlinExamQuestions`. */
interface KotlinExamTheme {
  theme_name: string;
  /** Sujeto con artículo, para arrancar las frases: 'La heladería', 'El vivero'. */
  negocio: string;
  /** Q1: qué se registra, cómo se llama cada registro y qué codifica el número del 1 al 4. */
  registroQ1: string;
  itemQ1: string;
  itemsQ1: string;
  /** "cuántas ventas" vs. "cuántos pedidos": concordancia con `itemsQ1`. */
  cuantosQ1: string;
  codigoQ1: string;
  opcionesQ1: [string, string, string, string];
  /** Q2: título de la pregunta y la métrica de 6 valores que se clasifica por rangos. */
  tituloQ2: string;
  metricaQ2: string;
  /** Q4: la `data class` de la lista, su campo de texto (el que se cuenta) y su campo numérico. */
  claseQ4: string;
  elementoQ4: string;
  elementosQ4: string;
  /** Concordancia con `elementosQ4`, igual que `cuantosQ1`. */
  cuantosQ4: string;
  listaQ4: string;
  campoQ4: string;
  valoresQ4: string;
  numeroQ4: string;
  totalQ4: string;
}

const KOTLIN_EXAM_THEMES: KotlinExamTheme[] = [
  {
    theme_name: 'Heladería', negocio: 'La heladería',
    registroQ1: 'las ventas del día', itemQ1: 'venta', itemsQ1: 'ventas', cuantosQ1: 'cuántas', codigoQ1: 'tipo de helado',
    opcionesQ1: ['Cono Simple', 'Cono Doble', 'Copa Especial', 'Banana Split'],
    tituloQ2: 'Clasificación de los turnos por helados vendidos',
    metricaQ2: 'la cantidad de helados vendidos en cada uno de sus 6 turnos de atención',
    claseQ4: 'Pedido', elementoQ4: 'pedido', elementosQ4: 'pedidos', cuantosQ4: 'cuántos', listaQ4: 'los pedidos del día',
    campoQ4: 'sabor', valoresQ4: 'Vainilla, Chocolate, Fresa o Mora',
    numeroQ4: 'bolas', totalQ4: 'totalBolas',
  },
  {
    theme_name: 'Pizzería', negocio: 'La pizzería',
    registroQ1: 'los pedidos del día', itemQ1: 'pedido', itemsQ1: 'pedidos', cuantosQ1: 'cuántos', codigoQ1: 'tamaño de pizza',
    opcionesQ1: ['Personal', 'Mediana', 'Familiar', 'Gigante'],
    tituloQ2: 'Clasificación de los repartidores por pizzas entregadas',
    metricaQ2: 'la cantidad de pizzas entregadas por cada uno de sus 6 repartidores',
    claseQ4: 'Pedido', elementoQ4: 'pedido', elementosQ4: 'pedidos', cuantosQ4: 'cuántos', listaQ4: 'los pedidos del día',
    campoQ4: 'sabor', valoresQ4: 'Hawaiana, Pepperoni, Vegetariana o Cuatro Quesos',
    numeroQ4: 'porciones', totalQ4: 'totalPorciones',
  },
  {
    theme_name: 'Vivero', negocio: 'El vivero',
    registroQ1: 'las ventas de plantas del día', itemQ1: 'venta', itemsQ1: 'ventas', cuantosQ1: 'cuántas', codigoQ1: 'tipo de planta',
    opcionesQ1: ['Suculenta', 'Helecho', 'Arbusto', 'Árbol Frutal'],
    tituloQ2: 'Clasificación de los días de feria por plantas vendidas',
    metricaQ2: 'la cantidad de plantas vendidas en cada uno de sus 6 días de feria',
    claseQ4: 'Venta', elementoQ4: 'venta', elementosQ4: 'ventas', cuantosQ4: 'cuántas', listaQ4: 'las ventas de la semana',
    campoQ4: 'categoria', valoresQ4: 'Interior, Exterior, Medicinal u Ornamental',
    numeroQ4: 'unidades', totalQ4: 'totalUnidades',
  },
  {
    theme_name: 'Taller de Bicicletas', negocio: 'El taller de bicicletas',
    registroQ1: 'los servicios realizados en el día', itemQ1: 'servicio', itemsQ1: 'servicios', cuantosQ1: 'cuántos', codigoQ1: 'tipo de servicio',
    opcionesQ1: ['Pinchazo', 'Ajuste de Frenos', 'Cambio de Cadena', 'Mantenimiento Completo'],
    tituloQ2: 'Clasificación de los días por bicicletas atendidas',
    metricaQ2: 'la cantidad de bicicletas atendidas en cada uno de los 6 días de la semana',
    claseQ4: 'Reparacion', elementoQ4: 'reparación', elementosQ4: 'reparaciones', cuantosQ4: 'cuántas', listaQ4: 'las reparaciones del mes',
    campoQ4: 'tipoBicicleta', valoresQ4: 'Urbana, Montaña, Ruta o Infantil',
    numeroQ4: 'repuestos', totalQ4: 'totalRepuestos',
  },
  {
    theme_name: 'Óptica', negocio: 'La óptica',
    registroQ1: 'las ventas de lentes del día', itemQ1: 'venta', itemsQ1: 'ventas', cuantosQ1: 'cuántas', codigoQ1: 'tipo de lente',
    opcionesQ1: ['Monofocal', 'Bifocal', 'Progresivo', 'Fotocromático'],
    tituloQ2: 'Clasificación de los consultorios por exámenes realizados',
    metricaQ2: 'la cantidad de exámenes visuales realizados en cada uno de sus 6 consultorios',
    claseQ4: 'Venta', elementoQ4: 'venta', elementosQ4: 'ventas', cuantosQ4: 'cuántas', listaQ4: 'las ventas del mes',
    campoQ4: 'marca', valoresQ4: 'Vision, Clarity, Optimo o Lumina',
    numeroQ4: 'unidades', totalQ4: 'totalUnidades',
  },
];

/** Las 4 consignas del examen de Kotlin, re-tematizadas para una variante. Mismo orden y mismas
 *  estructuras exigidas en las 5: Q1 y Q2 (2 pts c/u) condicionales + ciclos, Q3 y Q4 (3 pts c/u)
 *  funciones + ciclos. */
function buildKotlinExamQuestions(t: KotlinExamTheme): ExamQuestion[] {
  const [op1, op2, op3, op4] = t.opcionesQ1;
  const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
  const funcionQ4 = `analizar${cap(t.elementosQ4)}`;

  return [
    {
      order: 1, points: 2, title: `Recaudación del día por ${t.codigoQ1}`,
      statement:
        `${t.negocio} registra ${t.registroQ1} en una lista de códigos enteros, donde cada código indica el ${t.codigoQ1} (1: ${op1}, 2: ${op2}, 3: ${op3}, 4: ${op4}). ` +
        `Declara la lista con \`listOf\` e incluye al menos 6 ${t.itemsQ1}. Usando un ciclo \`for\` sobre la lista y una expresión \`when\` dentro del ciclo, calcula el precio de cada ${t.itemQ1} según esta tarifa: ` +
        `${op1} (1): $2.50; ${op2} (2): $4.00; ${op3} (3): $6.75; ${op4} (4): $9.50. ` +
        `Dentro del mismo ciclo, y usando un \`if\`, aplica un recargo del 10% sobre el precio cuando el código sea 4 (${op4}); acumula además la recaudación total del día y cuenta ${t.cuantosQ1} ${t.itemsQ1} quedaron en más de $5.00. ` +
        `Imprime el precio de cada ${t.itemQ1}, la recaudación total y el conteo. ` +
        `Debes usar: declaración de variables (\`val\` para la lista, \`var\` para los acumuladores), un ciclo \`for\` sobre la lista, una expresión \`when\` con un valor distinto en cada caso, y un \`if\` dentro del ciclo para el recargo.`,
    },
    {
      order: 2, points: 2, title: t.tituloQ2,
      statement:
        `${t.negocio} registró ${t.metricaQ2}, guardada en una lista de 6 números enteros. Declara la lista con \`listOf\` y, usando un ciclo \`for\` y una cadena \`if / else if / else\` (sin usar \`when\`), clasifica cada valor en: ` +
        `"Bajo" (menos de 10), "Medio" (de 10 a 24), "Alto" (de 25 a 49) y "Excelente" (50 o más). ` +
        `Dentro del mismo ciclo acumula el total de los 6 valores y cuenta cuántos quedaron clasificados como "Excelente". ` +
        `Imprime en cada vuelta el valor y su clasificación, y al final el total acumulado y el conteo de "Excelente". ` +
        `Debes usar: una lista (\`listOf\`), un ciclo \`for\` sobre esa lista, una cadena \`if / else if / else\` que compare rangos numéricos (no \`when\`, ni un código del 1 al 4 como en la pregunta anterior), y acumuladores declarados con \`var\` fuera del ciclo.`,
    },
    {
      order: 3, points: 3, title: 'Resumen de ventas del mes',
      statement:
        `${t.negocio} registró el monto vendido por 5 vendedores durante el mes, guardado en una lista de \`Double\`. ` +
        `Define la \`data class ResumenVentas(val total: Double, val sobreMeta: Int, val promedio: Double)\` y una función \`analizarVentas(montos: List<Double>, meta: Double): ResumenVentas\` que, usando un ciclo \`for\` sobre la lista, calcule el total vendido por el equipo, cuente con un \`if\` cuántos montos superan la \`meta\` recibida, y calcule el promedio (\`total / montos.size\`). ` +
        `La función debe retornar un \`ResumenVentas\` con los 3 valores. Llama a la función al menos 2 veces, con listas y metas distintas, e imprime los resultados. ` +
        `Todo el cálculo debe hacerse dentro del ciclo: no uses \`sum()\`, \`count()\`, \`average()\` ni \`filter()\`. ` +
        `Debes usar: una \`data class\`, una función con parámetros y tipo de retorno explícito, un ciclo \`for\` sobre una lista, un \`if\` dentro del ciclo para contar los que superan la meta, y el objeto de retorno con los 3 valores.`,
    },
    {
      order: 4, points: 3, title: `Conteo de ${t.elementosQ4} por ${t.campoQ4}`,
      statement:
        `${t.negocio} representa ${t.listaQ4} con una lista de objetos. Define la \`data class ${t.claseQ4}(val ${t.campoQ4}: String, val ${t.numeroQ4}: Int)\` y crea una lista con al menos 6 ${t.elementosQ4}, repitiendo valores de \`${t.campoQ4}\` entre ellos (${t.valoresQ4}). ` +
        `Define también la \`data class ResumenConteo(val conteos: Map<String, Int>, val masFrecuente: String, val ${t.totalQ4}: Int)\` y una función \`${funcionQ4}(${t.elementosQ4}: List<${t.claseQ4}>): ResumenConteo\` que, usando un ciclo \`for\` sobre la lista y un \`MutableMap<String, Int>\` que empieza vacío, cuente ${t.cuantosQ4} ${t.elementosQ4} hay de cada \`${t.campoQ4}\` — sin \`when\` y sin un \`if\` por cada valor posible: la clave del mapa debe ser el propio valor leído de cada objeto (\`conteos[clave] = (conteos[clave] ?: 0) + 1\`). ` +
        `En ese mismo recorrido acumula el total de \`${t.numeroQ4}\`. Luego, con un segundo ciclo \`for\` sobre el mapa y un \`if\`, determina cuál \`${t.campoQ4}\` tiene más ${t.elementosQ4}. La función debe retornar el \`ResumenConteo\` con los 3 valores. Imprime los resultados. ` +
        `No uses \`groupingBy\`, \`eachCount\`, \`maxByOrNull\` ni \`sumOf\`: todo debe resolverse con ciclos e \`if\`. ` +
        `Debes usar: dos \`data class\`, una función, un ciclo \`for\` sobre una lista de objetos, un \`MutableMap\` como contador dinámico (acceso por clave variable, no por nombre de propiedad fijo), y un \`if\` para determinar el máximo.`,
    },
  ];
}

@Injectable()
export class AppSeeder {
  constructor(
    @InjectRepository(Role)          private readonly rolesRepo:         Repository<Role>,
    @InjectRepository(User)          private readonly usersRepo:         Repository<User>,
    @InjectRepository(Course)        private readonly coursesRepo:       Repository<Course>,
    @InjectRepository(CourseSection) private readonly sectionsRepo:      Repository<CourseSection>,
    @InjectRepository(Lesson)        private readonly lessonsRepo:       Repository<Lesson>,
    @InjectRepository(LessonPage)    private readonly pagesRepo:         Repository<LessonPage>,
    @InjectRepository(ContentBlock)  private readonly blocksRepo:        Repository<ContentBlock>,
    @InjectRepository(VideoCourse)   private readonly videoCoursesRepo:  Repository<VideoCourse>,
    @InjectRepository(VideoSection)  private readonly videoSectionsRepo: Repository<VideoSection>,
    @InjectRepository(VideoLesson)   private readonly videoLessonsRepo:  Repository<VideoLesson>,
    @InjectRepository(ContactInfo)   private readonly contactInfoRepo:   Repository<ContactInfo>,
    @InjectRepository(ProfileItem)   private readonly profileRepo:       Repository<ProfileItem>,
    @InjectRepository(Project)       private readonly projectsRepo:      Repository<Project>,
    @InjectRepository(Resource)      private readonly resourcesRepo:     Repository<Resource>,
    @InjectRepository(PlaygroundTemplate) private readonly playgroundTemplatesRepo: Repository<PlaygroundTemplate>,
    @InjectRepository(ExamTemplate)  private readonly examTemplatesRepo: Repository<ExamTemplate>,
    @InjectRepository(ExamVersion)   private readonly examVersionsRepo:  Repository<ExamVersion>,
    @InjectRepository(LmsCourse)       private readonly lmsCoursesRepo:      Repository<LmsCourse>,
    @InjectRepository(LmsCourseUnit)   private readonly lmsUnitsRepo:        Repository<LmsCourseUnit>,
    @InjectRepository(LmsActivity)     private readonly lmsActivitiesRepo:   Repository<LmsActivity>,
    @InjectRepository(LmsQuizQuestion) private readonly lmsQuizQuestionsRepo: Repository<LmsQuizQuestion>,
    @InjectRepository(LmsQuizOption)   private readonly lmsQuizOptionsRepo:  Repository<LmsQuizOption>,
    @InjectRepository(LmsEnrollment)   private readonly lmsEnrollmentsRepo:  Repository<LmsEnrollment>,
  ) {}

  // ════════════════════════════════════════════════════════════════════════════
  async seed() {
    const adminRole   = await this.ensureRole('admin',   ['admin:*']);
    const teacherRole = await this.ensureRole('teacher', ['content:read', 'content:write']);
    const studentRole = await this.ensureRole('student', ['content:read']);

    const adminUser = await this.ensureUser('admin@higueraf.dev',   'Admin123*',   'Francisco', 'Higuera',  adminRole,   UserStatus.APPROVED);
    await this.ensureUser('student@higueraf.dev', 'Student123*', 'Demo',      'Student',  studentRole, UserStatus.APPROVED);
    const teacherUser = await this.ensureUser('teacher@higueraf.dev', 'Teacher123*', 'Demo',      'Teacher',  teacherRole, UserStatus.APPROVED);

    // ── Alumnos ficticios para probar la distribución round-robin de variantes ──
    const alumno1User = await this.ensureUser('alumno1.prueba@higueraf.dev', 'Alumno123*', 'Alumno', 'Uno',    studentRole, UserStatus.APPROVED);
    const alumno2User = await this.ensureUser('alumno2.prueba@higueraf.dev', 'Alumno123*', 'Alumno', 'Dos',    studentRole, UserStatus.APPROVED);
    await this.ensureUser('alumno3.prueba@higueraf.dev', 'Alumno123*', 'Alumno', 'Tres',   studentRole, UserStatus.APPROVED);
    await this.ensureUser('alumno4.prueba@higueraf.dev', 'Alumno123*', 'Alumno', 'Cuatro', studentRole, UserStatus.APPROVED);

    await this.seedContactInfo();
    await this.seedProfile();
    await this.seedProjects();
    await this.seedTutorials();
    await this.seedVideoCourses();
    await this.seedResources();
    await this.seedPlaygroundTemplates(adminUser);
    await this.seedExamTemplates(adminUser);
    await this.seedExamTemplateTypeScriptV2(adminUser);
    await this.seedExamTemplateTypeScriptIntermedio(adminUser);
    await this.seedExamTemplateFlutter(adminUser);
    await this.seedExamTemplateFlutterSingle(adminUser);
    await this.seedExamTemplateFlutterRealApi(adminUser);
    await this.seedExamTemplateFlutterRealApiSingle(adminUser);
    await this.seedExamTemplateNestJS(adminUser);
    await this.seedExamTemplateNestJSSingle(adminUser);
    await this.seedExamTemplateReact(adminUser);
    await this.seedExamTemplateReactSingle(adminUser);
    await this.seedExamTemplateReactNative(adminUser);
    await this.seedExamTemplateReactNativeSingle(adminUser);
    await this.seedExamTemplateReactRealApi(adminUser);
    await this.seedExamTemplateReactRealApiSingle(adminUser);
    await this.seedExamTemplateReactCrudRealApi(adminUser);
    await this.seedExamTemplateReactCrudRealApiSingle(adminUser);
    await this.seedExamTemplateReactCypress(adminUser);
    await this.seedExamTemplateReactCypressSingle(adminUser);
    await this.seedExamTemplateDom(adminUser);
    await this.seedExamTemplateDomSingle(adminUser);
    await this.seedExamTemplateHtmlArray(adminUser);
    await this.seedExamTemplateHtmlArraySingle(adminUser);
    await this.seedExamTemplateHtmlDesign(adminUser);
    await this.seedExamTemplateHtmlDesignV2(adminUser);
    await this.seedExamTemplateReactNativeBusinessRules(adminUser);
    await this.seedExamTemplateReactNativeBusinessRulesSingle(adminUser);
    await this.seedExamTemplateReactNativeSeguroMedico(adminUser);
    await this.seedExamTemplateReactCrudSeguroMedico(adminUser);
    await this.seedExamTemplatePythonBasico(adminUser);
    await this.seedExamTemplatePythonIntermedio(adminUser);
    await this.seedExamTemplateKotlinBasico(adminUser);
    await this.seedExamTemplateJsDomCrud(adminUser);
    await this.seedExamTemplateJsDomCrudV2(adminUser);
    await this.seedExamTemplateJsDomCrudV3(adminUser);
    await this.seedExamTemplateJsDomCrudV4(adminUser);
    await this.seedLmsTestCourse(teacherUser, [alumno1User, alumno2User]);

    return { ok: true };
  }

  // ── 1. Contacto ──────────────────────────────────────────────────────────────
  private async seedContactInfo() {
    const items = [
      { key: 'email',    label: 'Correo electrónico', value: 'franciscohiguera@gmail.com',              icon: 'Mail',     order: 0, is_visible: true  },
      { key: 'phone',    label: 'Teléfono',           value: '+593 98 470 9901',                        icon: 'Phone',    order: 1, is_visible: true  },
      { key: 'linkedin', label: 'LinkedIn',           value: 'https://www.linkedin.com/in/francisco-higuera/', icon: 'Linkedin', order: 2, is_visible: true  },
      { key: 'github',   label: 'GitHub',             value: 'https://github.com/higueraf',             icon: 'Github',   order: 3, is_visible: true  },
    ];
    for (const i of items) {
      const exists = await this.contactInfoRepo.findOne({ where: { key: i.key } });
      if (!exists) {
        await this.contactInfoRepo.save(this.contactInfoRepo.create(i));
      }
    }
  }

  // ── 2. Perfil / Curriculum ────────────────────────────────────────────────────
  private async seedProfile() {
    const items = [
      // ── Experiencia ──────────────────────────────────────────────────────────
      {
        type: ProfileItemType.EXPERIENCE, order: 0,
        title: 'Docente Universitario',
        subtitle: 'Universidad Tecnológica Equinoccial (UTE)',
        location: 'Quito, Ecuador',
        start_date: '2025-04', end_date: null,
        description: 'Docente de las materias Programación III, Programación IV y Calidad del Software. Formación de futuros ingenieros en desarrollo de software profesional.',
        tags: ['Python', 'Java', 'Calidad de Software', 'Docencia'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 1,
        title: 'Arquitecto de Software',
        subtitle: 'SZ Fiber System',
        location: 'Ecuador',
        start_date: '2024-06', end_date: '2025-04',
        description: 'Diseño e implementación de arquitectura para plataforma ecommerce ourshop.shop. Decisiones técnicas sobre stack, microservicios y despliegue en AWS.',
        tags: ['Java 21', 'Spring Boot', 'Angular 18', 'MSSQL', 'AWS'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 2,
        title: 'Software Backend Engineer',
        subtitle: 'JP Global Digital',
        location: 'Miami, USA (Remoto)',
        start_date: '2022-08', end_date: '2024-04',
        description: 'Desarrollo del Sistema Visor de Point Cloud para visualización de datos 3D. Arquitectura backend con C# .Net y NestJS, frontend con Vue.js y almacenamiento en Azure.',
        tags: ['C#', '.NET', 'NestJS', 'Vue.js', 'MSSQL', 'Azure'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 3,
        title: 'Backend Developer',
        subtitle: 'Mi Águila',
        location: 'Bogotá, Colombia (Remoto)',
        start_date: '2021-01', end_date: '2022-06',
        description: 'Desarrollo del Sistema de Rutas con geolocalización en tiempo real y Sistema Ecommerce multi-tenant. Stack mixto C#, Java Spring Boot, Python Django y AWS.',
        tags: ['C#', 'Vue.js', 'Java', 'Spring Boot', 'Python', 'Django', 'PostgreSQL', 'AWS'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 4,
        title: 'Fullstack Developer',
        subtitle: 'Corefix',
        location: 'Ciudad de México, México (Remoto)',
        start_date: '2020-06', end_date: '2020-12',
        description: 'Desarrollo de Sistema Ecommerce con Python Django en el backend, Angular en el frontend y C# para integraciones con servicios externos.',
        tags: ['Python', 'Django', 'Angular', 'C#'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 5,
        title: 'Fullstack Developer – Freelancer',
        subtitle: 'MiWeb',
        location: 'Quito, Ecuador',
        start_date: '2020-01', end_date: '2021-01',
        description: 'Implementación y personalización de Sistema Contable sobre Odoo ERP. Desarrollo de módulos personalizados con Python, Django y JavaScript.',
        tags: ['Python', 'Django', 'Odoo ERP', 'JavaScript'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 6,
        title: 'Fullstack Developer – Freelancer',
        subtitle: 'Ministerio de Agricultura y Cría del Ecuador',
        location: 'Quito, Ecuador',
        start_date: '2020-01', end_date: '2020-02',
        description: 'Desarrollo del Sistema de Control de Proyectos para gestión y seguimiento de proyectos agrícolas institucionales.',
        tags: ['PHP', 'Laravel', 'JavaScript'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 7,
        title: 'Fullstack Developer',
        subtitle: 'Hermes.ec',
        location: 'Quito, Ecuador',
        start_date: '2017-03', end_date: '2020-12',
        description: 'Desarrollo y mantenimiento de Sistema Contable integral para empresa de logística. Arquitectura full-stack con Python Django, JavaScript y Java para módulos de reportería.',
        tags: ['Python', 'Django', 'JavaScript', 'Java'],
      },
      {
        type: ProfileItemType.EXPERIENCE, order: 8,
        title: 'Analista de Sistemas',
        subtitle: 'Secretaría de Salud del Estado Falcón',
        location: 'Falcón, Venezuela',
        start_date: '1998-09', end_date: '2017-02',
        description: 'Administración del Sistema Administrativo institucional, administración de servidores Linux y desarrollo de aplicaciones. Integración con sistemas de la UNEFM y UNEFA.',
        tags: ['PHP', 'CakePHP', 'PostgreSQL', 'Visual Basic', 'Linux'],
      },

      // ── Educación ────────────────────────────────────────────────────────────
      {
        type: ProfileItemType.EDUCATION, order: 0,
        title: 'Master en Ingeniería Biomédica',
        subtitle: 'Universidad Central "Marta Abreu" de Las Villas',
        location: 'Santa Clara, Cuba',
        start_date: '2013', end_date: '2016',
        description: 'Especialización en aplicación de tecnologías de la información al ámbito biomédico y sistemas de salud.',
        tags: ['Ingeniería Biomédica', 'Sistemas de Salud', 'TIC'],
      },
      {
        type: ProfileItemType.EDUCATION, order: 1,
        title: 'Ingeniero en Sistemas',
        subtitle: 'UNEFA – Universidad Nacional de las Fuerzas Armadas',
        location: 'Falcón, Venezuela',
        start_date: '2006', end_date: '2012',
        description: 'Formación en ingeniería de sistemas, desarrollo de software, redes, bases de datos y administración de servidores.',
        tags: ['Ingeniería de Sistemas', 'Redes', 'Bases de datos'],
      },

      // ── Certificaciones ──────────────────────────────────────────────────────
      {
        type: ProfileItemType.CERTIFICATION, order: 0,
        title: 'AWS: Building Modern Python Applications on AWS',
        subtitle: 'Amazon Web Services',
        description: 'Certificación en construcción de aplicaciones modernas con Python sobre servicios AWS: Lambda, API Gateway, DynamoDB, S3 y más.',
        tags: ['AWS', 'Python', 'Lambda', 'API Gateway', 'Cloud'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 1,
        title: 'Big Data: Basic Principles',
        subtitle: 'Certificación en Big Data',
        description: 'Fundamentos de Big Data: procesamiento distribuido, ecosistema Hadoop, principios de análisis de grandes volúmenes de datos.',
        tags: ['Big Data', 'Hadoop', 'Data Engineering'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 2,
        title: 'Lenguajes de Programación: C# .Net Core, Python, Nodejs, Java, PHP, Angular, React',
        subtitle: 'Certificaciones técnicas múltiples',
        description: 'Certificaciones en múltiples lenguajes y frameworks de desarrollo de software tanto para backend como frontend.',
        tags: ['C#', '.NET Core', 'Python', 'Node.js', 'Java', 'PHP', 'Angular', 'React'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 3,
        title: 'Bases de Datos: PostgreSQL, MySQL, MongoDB, MSSQL',
        subtitle: 'Certificaciones en Bases de Datos',
        description: 'Dominio certificado en motores de bases de datos relacionales y NoSQL para diseño, optimización y administración.',
        tags: ['PostgreSQL', 'MySQL', 'MongoDB', 'MSSQL'],
      },

      // ── Cursos y capacitaciones ──────────────────────────────────────────────
      {
        type: ProfileItemType.CERTIFICATION, order: 4,
        title: 'Bootcamp en Desarrollo Front End',
        subtitle: 'Universidad UTE · Xtratego Academy · OIM',
        location: 'Quito, Ecuador',
        start_date: '2024-11',
        description: 'Bootcamp de 720 horas (15 créditos) en modalidad híbrida, con el aval académico de la Universidad UTE.',
        tags: ['Frontend', 'JavaScript', 'HTML', 'CSS'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 5,
        title: 'Bootcamp Fullstack .NET Core y Angular',
        subtitle: 'CITEC · Grupo Viamatica · OIM',
        location: 'Ecuador',
        start_date: '2024-03',
        description: 'Bootcamp de 95 horas en desarrollo fullstack con .NET Core y Angular.',
        tags: ['.NET Core', 'Angular', 'C#'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 6,
        title: 'MEAN Stack E-Commerce App: Angular 15, NX, PrimeNg',
        subtitle: 'Udemy',
        start_date: '2024-01',
        description: 'Curso de 28 horas sobre desarrollo de una aplicación de ecommerce con stack MEAN, Angular 15, NX y PrimeNg.',
        tags: ['Angular', 'MongoDB', 'Express', 'Node.js', 'NX'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 7,
        title: '[NEW] Master Spring Boot Microservice & Angular K8s CICD AWS',
        subtitle: 'Udemy',
        start_date: '2025-05',
        description: 'Curso de 12 horas sobre microservicios con Spring Boot, Angular, Kubernetes, CI/CD y AWS.',
        tags: ['Spring Boot', 'Angular', 'Kubernetes', 'CI/CD', 'AWS'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 8,
        title: 'NestJs: Microservicios con NestJs, AWS, Docker Profesional',
        subtitle: 'Udemy',
        start_date: '2023-04',
        description: 'Curso de 7.5 horas sobre arquitectura de microservicios con NestJS, AWS y Docker.',
        tags: ['NestJS', 'AWS', 'Docker', 'Microservicios'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 9,
        title: 'Full Stack: Angular and Java Spring Boot E-Commerce Website',
        subtitle: 'Udemy',
        start_date: '2025-07',
        description: 'Curso de 26 horas sobre desarrollo de un ecommerce fullstack con Angular y Java Spring Boot.',
        tags: ['Angular', 'Java', 'Spring Boot'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 10,
        title: 'Agile Project Management Scrum',
        subtitle: 'AICAD Business School',
        location: 'Las Palmas de Gran Canaria, España',
        start_date: '2025-07',
        description: 'Curso de 56 horas sobre gestión ágil de proyectos con la metodología Scrum.',
        tags: ['Agile', 'Scrum', 'Gestión de Proyectos'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 11,
        title: 'Elaboración de Ítems de Evaluación de Base Estructurada',
        subtitle: 'Universidad UTE · Centro de Evaluación e Innovación Educativa',
        location: 'Quito, Ecuador',
        start_date: '2025-07',
        description: 'Capacitación de 32 horas sobre elaboración de ítems de evaluación de base estructurada.',
        tags: ['Docencia', 'Evaluación Educativa'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 12,
        title: 'Organismos Paritarios de Seguridad y Salud en el Trabajo',
        subtitle: 'Ministerio del Trabajo del Ecuador',
        location: 'Quito, Ecuador',
        start_date: '2025-07',
        description: 'Curso sobre conformación y funcionamiento de organismos paritarios de seguridad y salud en el trabajo.',
        tags: ['Seguridad y Salud en el Trabajo'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 13,
        title: 'English for IT 1',
        subtitle: 'Cisco Networking Academy · OpenEDG',
        start_date: '2025-09',
        description: 'Credencial de nivel estudiante en inglés técnico orientado a IT: seguridad de la información, soporte, redes y desarrollo de software.',
        tags: ['Inglés Técnico', 'IT'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 14,
        title: 'Flipped Learning: Una Ruta hacia la Innovación Educativa 2E',
        subtitle: 'Universidad UTE · PENSER',
        start_date: '2025-10',
        description: 'Curso de 40 horas académicas sobre aula invertida como estrategia de innovación educativa.',
        tags: ['Docencia', 'Innovación Educativa'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 15,
        title: 'Empresa Segura, Líder en Tolerancia Cero frente a la Violencia contra las Mujeres',
        subtitle: 'Ministerio del Trabajo del Ecuador · Cooperación Alemana (GIZ)',
        location: 'Ecuador',
        start_date: '2025-11',
        description: 'Curso virtual de 12 horas sobre prevención y erradicación de la violencia contra las mujeres en el ámbito laboral.',
        tags: ['Igualdad de Género', 'Ambiente Laboral'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 16,
        title: 'English for IT I',
        subtitle: 'MICITT · Centro Comunitario Inteligente',
        location: 'San José, Costa Rica',
        start_date: '2025-12',
        description: 'Curso de 50 horas de inglés técnico para IT, con nota de 86/100, en el marco del Programa Nacional de Centros Comunitarios Inteligentes.',
        tags: ['Inglés Técnico', 'IT'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 17,
        title: 'Curso Educativo Funcional de Odoo',
        subtitle: 'Odoo S.A.',
        start_date: '2026-03',
        description: 'Certificación de logros sobre el uso funcional de Odoo ERP.',
        tags: ['Odoo', 'ERP'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 18,
        title: 'Universidad Segura: Libre de Violencia contra las Mujeres',
        subtitle: 'Universidad UTE · Observatorio de Género · Cooperación Alemana (GIZ)',
        location: 'Quito, Ecuador',
        start_date: '2026-06',
        description: 'Curso asincrónico de 10 horas sobre prevención de la violencia contra las mujeres en el ámbito universitario.',
        tags: ['Igualdad de Género'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 19,
        title: 'Derechos Humanos, Inclusión Laboral y Buenas Prácticas para Personas con Discapacidad',
        subtitle: 'Universidad Metropolitana (UMET) · CONADIS',
        location: 'Ecuador',
        start_date: '2026-07',
        description: 'Curso de 30 horas con aval académico de la Universidad Metropolitana y la Fundación Metropolitana.',
        tags: ['Derechos Humanos', 'Inclusión Laboral'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 20,
        title: 'Estadística para la Investigación',
        start_date: '2026-07',
        description: 'Curso de 30 horas sobre análisis estadístico descriptivo e inferencial con R y Jamovi para proyectos de investigación.',
        tags: ['Estadística', 'R', 'Jamovi', 'Investigación'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 21,
        title: 'Ingeniería Experimental',
        start_date: '2026-08',
        description: 'Curso de 40 horas sobre métodos de investigación experimental y diseño de investigaciones científicas.',
        tags: ['Investigación', 'Metodología Científica'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 22,
        title: 'English for Business and Entrepreneurship MOOC',
        subtitle: 'OPEN MOOCs · U.S. Department of State',
        start_date: '2025-06',
        description: 'MOOC de inglés para negocios y emprendimiento del Online Professional English Network (OPEN).',
        tags: ['Inglés de Negocios'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 23,
        title: 'Primera Ayuda Psicológica (PAP)',
        subtitle: 'Universidad UTE',
        location: 'Quito, Ecuador',
        start_date: '2025-05',
        description: 'Curso virtual de 8 horas sobre primeros auxilios psicológicos.',
        tags: ['Primeros Auxilios Psicológicos'],
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 24,
        title: 'Desarrollo de Aplicaciones Web: Conceptos Básicos',
        subtitle: 'University of New Mexico (Coursera)',
        start_date: '2020-11',
        description: 'Curso introductorio sobre los conceptos básicos del desarrollo de aplicaciones web.',
        tags: ['Desarrollo Web'],
        url: 'https://coursera.org/verify/3ZGG65QJK6YX',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 25,
        title: 'Diseñando Páginas Web con Bootstrap 4',
        subtitle: 'Universidad Austral (Coursera)',
        start_date: '2020-12',
        description: 'Curso sobre diseño de páginas web responsivas utilizando el framework Bootstrap 4.',
        tags: ['Bootstrap', 'CSS', 'Diseño Web'],
        url: 'https://coursera.org/verify/KG7XWR6JHXPE',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 26,
        title: 'Programando con Java para Aplicaciones Android',
        subtitle: 'Universidad Nacional Autónoma de México (Coursera)',
        start_date: '2020-11',
        description: 'Curso de 11 horas sobre desarrollo de aplicaciones móviles Android con Java.',
        tags: ['Java', 'Android'],
        url: 'https://coursera.org/verify/NZ7MLW7VC982',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 27,
        title: 'Big Data: Adquisición y Almacenamiento de Datos',
        subtitle: 'Universitat Autònoma de Barcelona (Coursera)',
        start_date: '2020-11',
        description: 'Curso de 16 horas sobre técnicas de adquisición y almacenamiento de grandes volúmenes de datos.',
        tags: ['Big Data'],
        url: 'https://coursera.org/verify/LVPWMNHV7BFH',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 28,
        title: 'Big Data: El Impacto de los Datos Masivos en la Sociedad Actual',
        subtitle: 'Universitat Autònoma de Barcelona (Coursera)',
        start_date: '2020-11',
        description: 'Curso de 7 horas sobre el impacto social, económico y ético del Big Data.',
        tags: ['Big Data'],
        url: 'https://coursera.org/verify/NGLRN6HVQZHF',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 29,
        title: 'Estructuras de Datos en Python',
        subtitle: 'Universidad Austral (Coursera)',
        start_date: '2020-11',
        description: 'Curso sobre estructuras de datos fundamentales aplicadas con Python.',
        tags: ['Python', 'Estructuras de Datos'],
        url: 'https://coursera.org/verify/B4N975UNVV2T',
      },
      {
        type: ProfileItemType.CERTIFICATION, order: 30,
        title: 'Introducción a la Programación con Python',
        subtitle: 'Universidad Austral (Coursera)',
        start_date: '2020-11',
        description: 'Curso introductorio de programación utilizando el lenguaje Python.',
        tags: ['Python'],
        url: 'https://coursera.org/verify/NMSKPBWUM7AS',
      },

      // ── Habilidades técnicas ──────────────────────────────────────────────────
      {
        type: ProfileItemType.SKILL, order: 0,
        title: 'Backend Development',
        description: 'Python (10 años) · Django (7 años) · PHP / CakePHP (10 años) · Java / Spring Boot (7 años) · Node.js (5 años) · TypeScript / NestJS (5 años) · AdonisJS · ExpressJS · Laravel · C# / .NET',
        tags: ['Python', 'Django', 'Java', 'Spring Boot', 'NestJS', 'PHP', 'Laravel', 'C#', '.NET'],
      },
      {
        type: ProfileItemType.SKILL, order: 1,
        title: 'Frontend Development',
        description: 'React.js (5 años) · Angular (5 años) · Vue.js (5 años) · TypeScript · JavaScript',
        tags: ['React', 'Angular', 'Vue.js', 'TypeScript', 'JavaScript'],
      },
      {
        type: ProfileItemType.SKILL, order: 2,
        title: 'Bases de datos',
        description: 'PostgreSQL · MySQL · MongoDB · MSSQL · Diseño de esquemas, optimización de queries y administración.',
        tags: ['PostgreSQL', 'MySQL', 'MongoDB', 'MSSQL'],
      },
      {
        type: ProfileItemType.SKILL, order: 3,
        title: 'DevOps & Cloud',
        description: 'AWS (5 años) · Azure (5 años) · GitHub / GitHub Actions (5 años) · Docker · Linux servers · Redes LAN/WAN/MAN',
        tags: ['AWS', 'Azure', 'Docker', 'GitHub Actions', 'Linux'],
      },
      {
        type: ProfileItemType.SKILL, order: 4,
        title: 'Gestión & Arquitectura',
        description: 'Análisis de sistemas · Diseño de arquitectura de software · Gestión de proyectos · Toma de decisiones técnicas · Soporte técnico.',
        tags: ['Arquitectura de Software', 'Gestión de Proyectos', 'Análisis de Sistemas'],
      },

      // ── Idiomas ───────────────────────────────────────────────────────────────
      {
        type: ProfileItemType.LANGUAGE, order: 0,
        title: 'Español', subtitle: 'Nativo', tags: [],
      },
      {
        type: ProfileItemType.LANGUAGE, order: 1,
        title: 'Inglés', subtitle: 'Intermedio (B2)', tags: [],
      },

      // ── Publicaciones ────────────────────────────────────────────────────────
      {
        type: ProfileItemType.PUBLICATION, order: 0,
        title: 'Quantum Machine Learning en la Era NISQ: Brechas más allá del MNIST, Modelos Híbridos y Perspectivas',
        subtitle: 'Sello Editorial Institución Universitaria Mayor de Cartagena (UMAYOR)',
        location: 'Cartagena de Indias, Colombia',
        start_date: '2026-08',
        description: 'Capítulo de libro aceptado tras evaluación académica por pares (doble ciego), resultado de investigación original sobre Quantum Machine Learning.',
        tags: ['Quantum Machine Learning', 'Investigación', 'Capítulo de Libro'],
      },
      {
        type: ProfileItemType.PUBLICATION, order: 1,
        title: 'Entre Algoritmos y Humanidad: IA, Ética e Innovación en las Organizaciones Contemporáneas',
        subtitle: 'Sello Editorial Institución Universitaria Mayor de Cartagena (UMAYOR) — coautoría con Yamilet T. García de Higuera y Juan Carlos Núñez Morales',
        location: 'Cartagena de Indias, Colombia',
        start_date: '2026-08',
        description: 'Capítulo de libro aceptado tras evaluación académica por pares (doble ciego), sobre inteligencia artificial, ética e innovación organizacional.',
        tags: ['Inteligencia Artificial', 'Ética', 'Capítulo de Libro'],
      },

      // ── Ponencias ────────────────────────────────────────────────────────────
      {
        type: ProfileItemType.TALK, order: 0,
        title: 'Quantum Machine Learning en la Era NISQ: Brechas más allá del MNIST, Modelos Híbridos y Perspectivas',
        subtitle: 'II Simposio Internacional de Ciencia Abierta 2026 — Universidad Mayor de Cartagena',
        location: 'Cartagena de Indias, Colombia',
        start_date: '2026-05',
        description: 'Ponencia presentada dentro del eje temático de Tecnología e Innovación, sobre Quantum Machine Learning en la era NISQ.',
        tags: ['Quantum Machine Learning', 'Investigación'],
      },
      {
        type: ProfileItemType.TALK, order: 1,
        title: 'Automatización de Flujos con N8N: Webhooks, APIs y Notificaciones Multi-canal',
        subtitle: '22º Festival Latinoamericano de Instalación de Software Libre (FLISOL) — Universidad UTE · Fundación Openlab Ecuador',
        location: 'Quito, Ecuador',
        start_date: '2026-04',
        description: 'Ponencia sobre automatización de flujos de trabajo con n8n: integración de webhooks, consumo de APIs y notificaciones multi-canal.',
        tags: ['n8n', 'Automatización', 'Webhooks', 'APIs'],
      },
      {
        type: ProfileItemType.TALK, order: 2,
        title: 'MCP: Model Context Protocol — Extendiendo las Capacidades de Claude con Herramientas, APIs y GitHub',
        subtitle: '22º Festival Latinoamericano de Instalación de Software Libre (FLISOL) — Universidad UTE · Fundación Openlab Ecuador',
        location: 'Quito, Ecuador',
        start_date: '2026-04',
        description: 'Ponencia sobre Model Context Protocol (MCP): cómo extender las capacidades de Claude conectándolo a herramientas, APIs y GitHub.',
        tags: ['MCP', 'Claude', 'IA', 'GitHub'],
      },
      {
        type: ProfileItemType.TALK, order: 3,
        title: 'Variabilidad del Ritmo Cardíaco Basado en Herramientas Libres',
        subtitle: 'Jornadas Científicas UNEFM',
        location: 'Falcón, Venezuela',
        start_date: '2016-07',
        description: 'Ponencia sobre análisis de variabilidad del ritmo cardíaco utilizando herramientas de software libre, presentada en las Jornadas Científicas de la UNEFM.',
        tags: ['Ingeniería Biomédica', 'Software Libre'],
      },
    ];

    for (const p of items) {
      const exists = await this.profileRepo.findOne({
        where: { type: p.type, title: p.title }
      });
      if (!exists) {
        await this.profileRepo.save(this.profileRepo.create({ ...p, is_visible: true }));
      }
    }
  }

  // ── 3. Proyectos ──────────────────────────────────────────────────────────────
  private async seedProjects() {
    if ((await this.projectsRepo.count()) > 0) return;

    const projects = [
      {
        title: 'Sistema de Control de Eventos Científicos',
        slug: 'sistema-control-eventos-cientificos',
        description: 'Plataforma web para gestión integral de conferencias y eventos académicos: ponencias, revisión por pares, programa y certificados.',
        long_description: `Sistema completo para la gestión de eventos científicos y conferencias académicas, desarrollado con Django REST Framework y React + TypeScript.

Módulos principales:
- **Gestión de eventos**: creación y configuración de conferencias con fechas, sede, capacidad y modalidades (presencial, virtual, híbrida).
- **Envío y gestión de ponencias**: los autores registran sus trabajos con título, resumen, palabras clave y archivo PDF. Control de estados: enviado → en revisión → aceptado / rechazado.
- **Revisión por pares (double-blind)**: asignación automática de revisores según área temática. Formulario de evaluación con rúbrica configurable y comentarios anónimos.
- **Gestión de participantes**: registro de asistentes, ponentes y revisores con roles diferenciados. Confirmación de asistencia y control de cupos.
- **Programa científico**: construcción visual del programa con tracks paralelos, sesiones y asignación de salas.
- **Generación de certificados**: emisión automática de certificados de participación y presentación en PDF con firma digital.
- **Panel administrativo**: dashboard con métricas del evento, gestión de comités, exportación de reportes en Excel/CSV.`,
        tech_stack: ['Python', 'Django', 'Django REST Framework', 'React', 'TypeScript', 'PostgreSQL', 'Celery', 'Redis', 'Docker'],
        url: null,
        repo_url: null,
        thumbnail: null,
        order: 0,
        status: ProjectStatus.PUBLISHED,
      },
      {
        title: 'Plataforma de Cursos y Tutoriales',
        slug: 'plataforma-cursos-tutoriales',
        description: 'LMS completo con cursos en video, tutoriales paginados, panel administrativo y control de acceso por roles.',
        long_description: `Sistema de gestión de aprendizaje (LMS) construido con NestJS + TypeORM en el backend y React + TypeScript en el frontend.

Características principales:
- Cursos estructurados en secciones, lecciones y páginas con bloques de contenido enriquecido (Markdown, código con syntax highlighting, video embed).
- Panel administrativo completo para gestión de cursos, lecciones, proyectos, curriculum, recursos y contacto.
- Autenticación con JWT almacenado en cookies HttpOnly — sin localStorage.
- Control de acceso por rol: contenido libre vs. contenido para usuarios registrados y aprobados.
- Vista de lector paginada (sin scroll infinito) con navegación prev/next entre páginas.
- Flujo de aprobación de usuarios: registro → pendiente → aprobado/rechazado por el admin.`,
        tech_stack: ['NestJS', 'TypeORM', 'PostgreSQL', 'React', 'TypeScript', 'Vite', 'TanStack Query', 'Tailwind CSS', 'Docker'],
        url: null,
        repo_url: 'https://github.com/higueraf',
        thumbnail: null,
        order: 1,
        status: ProjectStatus.PUBLISHED,
      },
      {
        title: 'Sistema Visor de Point Cloud',
        slug: 'sistema-visor-point-cloud',
        description: 'Aplicación para visualización e inspección de datos de nube de puntos 3D generados por escáner LiDAR, con backend .NET y Azure.',
        long_description: `Sistema desarrollado para JP Global Digital (Miami) orientado a la visualización e inspección de datos de Point Cloud (nubes de puntos) capturados con escáneres LiDAR.

Arquitectura y funcionalidades:
- Backend con C# .NET para procesamiento y conversión de formatos de Point Cloud (LAS, LAZ, E57).
- API REST con NestJS para servir datos de manera eficiente al cliente web.
- Frontend Vue.js con Three.js para renderizado 3D interactivo de las nubes de puntos en el navegador.
- Almacenamiento en Azure Blob Storage para archivos de gran tamaño.
- Base de datos MSSQL para metadatos de proyectos, escaneos y usuarios.
- Autenticación y autorización por roles: operador, supervisor, cliente.`,
        tech_stack: ['C#', '.NET', 'NestJS', 'Vue.js', 'Three.js', 'MSSQL', 'Azure Blob Storage', 'Azure'],
        url: null,
        repo_url: null,
        thumbnail: null,
        order: 2,
        status: ProjectStatus.PUBLISHED,
      },
      {
        title: 'Sistema de Rutas y Ecommerce — Mi Águila',
        slug: 'sistema-rutas-ecommerce-mi-aguila',
        description: 'Sistema de geolocalización de rutas en tiempo real y plataforma ecommerce multi-tenant para empresa de logística en Colombia.',
        long_description: `Dos sistemas desarrollados para Mi Águila (Bogotá, Colombia) en trabajo remoto:

**Sistema de Rutas (Geolocalización):**
- Tracking en tiempo real de conductores y paquetes con WebSockets.
- Mapas interactivos con leaflet.js para visualización de rutas activas.
- Algoritmo de optimización de rutas considerando tráfico y prioridad de entrega.
- Integración con Google Maps API y servicios de geocodificación.
- Notificaciones push al cliente sobre estado de su entrega.

**Sistema Ecommerce Multi-tenant:**
- Arquitectura multi-empresa: cada cliente tiene su tienda con dominio propio.
- Catálogo de productos con variantes, inventario y precios diferenciados.
- Integración con pasarelas de pago locales e internacionales.
- Panel de administración por tenant con métricas de ventas y gestión de pedidos.`,
        tech_stack: ['C#', 'Vue.js', 'Java', 'Spring Boot', 'Python', 'Django', 'PostgreSQL', 'AWS', 'WebSockets', 'Redis'],
        url: null,
        repo_url: null,
        thumbnail: null,
        order: 3,
        status: ProjectStatus.PUBLISHED,
      },
      {
        title: 'Sistema Contable Hermes.ec',
        slug: 'sistema-contable-hermes',
        description: 'Sistema contable integral para empresa de logística con módulos de facturación, inventario, nómina y reportería financiera.',
        long_description: `Sistema contable desarrollado durante más de 3 años en Hermes.ec (Quito, Ecuador), empresa del sector logístico.

Módulos implementados:
- **Contabilidad general**: plan de cuentas configurable, asientos contables, libro mayor y diario.
- **Facturación electrónica**: emisión de facturas, notas de crédito y débito conforme a normativa del SRI Ecuador.
- **Inventario**: control de stock, movimientos, valoración FIFO/promedio y toma de inventario.
- **Nómina**: cálculo de rol de pagos, beneficios sociales, décimos y liquidaciones según legislación ecuatoriana.
- **Cuentas por cobrar / pagar**: gestión de cartera, vencimientos y conciliaciones.
- **Reportería**: estados financieros (Balance General, P&G, Flujo de Caja) y exportación a Excel.`,
        tech_stack: ['Python', 'Django', 'JavaScript', 'Java', 'PostgreSQL'],
        url: null,
        repo_url: null,
        thumbnail: null,
        order: 4,
        status: ProjectStatus.PUBLISHED,
      },
      {
        title: 'Ecommerce Ourshop.shop',
        slug: 'ecommerce-ourshop',
        description: 'Plataforma ecommerce moderna con arquitectura de microservicios, Java 21 + Spring Boot en el backend y Angular 18 en el frontend.',
        long_description: `Plataforma de comercio electrónico desarrollada como Arquitecto de Software en SZ Fiber System.

Decisiones arquitectónicas y características:
- Arquitectura de microservicios con Spring Boot 3 y Java 21 (Virtual Threads para concurrencia).
- API Gateway centralizado para enrutamiento, autenticación y rate limiting.
- Frontend SPA con Angular 18 (Signals, defer blocks, standalone components).
- Base de datos MSSQL con esquemas separados por servicio (catalog, orders, users, payments).
- Despliegue en AWS: ECS Fargate para contenedores, RDS para base de datos, CloudFront para el frontend.
- CI/CD con GitHub Actions: build, tests, push a ECR y deploy automático en ECS.`,
        tech_stack: ['Java 21', 'Spring Boot 3', 'Angular 18', 'MSSQL', 'AWS ECS', 'AWS RDS', 'CloudFront', 'Docker', 'GitHub Actions'],
        url: 'https://ourshop.shop',
        repo_url: null,
        thumbnail: null,
        order: 5,
        status: ProjectStatus.PUBLISHED,
      },
    ];

    for (const p of projects) {
      const exists = await this.projectsRepo.findOne({ where: { slug: p.slug } });
      if (!exists) {
        await this.projectsRepo.save(this.projectsRepo.create(p));
      }
    }
  }

  // ── 4. Tutoriales (cursos de texto) ───────────────────────────────────────────
  private async seedTutorials() {
    const t1Slug = 'django-rest-framework-desde-cero';
    const t1Exists = await this.coursesRepo.findOne({ where: { slug: t1Slug } });
    
    if (!t1Exists) {
      const course = await this.coursesRepo.save(this.coursesRepo.create({
        title: 'Django REST Framework desde cero',
        slug: 'django-rest-framework-desde-cero',
        description: 'Construye APIs profesionales con Python y Django REST Framework. Desde instalación hasta autenticación JWT y permisos personalizados.',
        level: 'Principiante',
        status: 'PUBLISHED',
      }));

      const s1 = await this.sectionsRepo.save(this.sectionsRepo.create({ course, title: 'Introducción y setup', order: 1, status: 'PUBLISHED' }));
      const l1_1 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s1, title: '¿Qué es Django REST Framework?', slug: 'que-es-django-rest-framework', summary: 'Visión general del framework y sus ventajas frente a Django puro.', order: 1, status: 'PUBLISHED' }));
      const l1_2 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s1, title: 'Instalación y proyecto base', slug: 'instalacion-y-proyecto-base', summary: 'Configura tu entorno virtual, instala dependencias y crea el proyecto inicial.', order: 2, status: 'PUBLISHED' }));

      const s2 = await this.sectionsRepo.save(this.sectionsRepo.create({ course, title: 'Serializers y Views', order: 2, status: 'PUBLISHED' }));
      const l2_1 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s2, title: 'Serializers: del modelo al JSON', slug: 'serializers-del-modelo-al-json', summary: 'Transforma modelos Django en JSON con ModelSerializer.', order: 1, status: 'PUBLISHED' }));
      const l2_2 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s2, title: 'APIView vs ViewSet', slug: 'apiview-vs-viewset', summary: 'Cuándo usar cada enfoque y cómo registrar rutas con routers.', order: 2, status: 'PUBLISHED' }));

      const s3 = await this.sectionsRepo.save(this.sectionsRepo.create({ course, title: 'Autenticación con JWT', order: 3, status: 'PUBLISHED' }));
      const l3_1 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s3, title: 'Configurar djangorestframework-simplejwt', slug: 'configurar-simplejwt', summary: 'Instala y configura JWT, rutas de token y refresh.', order: 1, status: 'PUBLISHED' }));

      await this.makePage(l1_1, 'Introducción', 1, 6, `# ¿Qué es Django REST Framework?

Django REST Framework (DRF) es la librería de referencia para construir **APIs RESTful** con Python y Django de forma robusta y escalable.

## ¿Por qué DRF?

- Serialización automática de modelos a JSON/XML.
- Sistema de autenticación pluggable: Session, Token, JWT, OAuth2.
- Permisos y throttling configurables por vista o globalmente.
- Browsable API: explora tus endpoints desde el navegador sin Postman.
- Documentación automática con drf-spectacular (OpenAPI 3.0).

## Requisitos previos

- Python 3.10+
- Django 4.x o superior
- Conocimiento básico de modelos y vistas Django`);

      await this.makePage(l1_2, 'Instalación', 1, 8, `# Instalación y proyecto base

## Entorno virtual y dependencias

\`\`\`bash
python -m venv venv
source venv/bin/activate        # Linux / macOS
venv\\Scripts\\activate            # Windows

pip install django djangorestframework
pip install djangorestframework-simplejwt
pip install django-cors-headers
\`\`\`

## Crear proyecto

\`\`\`bash
django-admin startproject config .
python manage.py startapp api
\`\`\`

## Registrar en INSTALLED_APPS

\`\`\`python
# config/settings.py
INSTALLED_APPS = [
    ...
    'rest_framework',
    'corsheaders',
    'api',
]

MIDDLEWARE = [
    'corsheaders.middleware.CorsMiddleware',
    ...
]

REST_FRAMEWORK = {
    'DEFAULT_AUTHENTICATION_CLASSES': [
        'rest_framework_simplejwt.authentication.JWTAuthentication',
    ],
    'DEFAULT_PERMISSION_CLASSES': [
        'rest_framework.permissions.IsAuthenticatedOrReadOnly',
    ],
    'DEFAULT_PAGINATION_CLASS': 'rest_framework.pagination.PageNumberPagination',
    'PAGE_SIZE': 20,
}
\`\`\``);

      await this.makePage(l2_1, 'Serializers', 1, 10, `# Serializers: del modelo al JSON

## ModelSerializer básico

\`\`\`python
# api/serializers.py
from rest_framework import serializers
from .models import Article

class ArticleSerializer(serializers.ModelSerializer):
    class Meta:
        model        = Article
        fields       = ['id', 'title', 'content', 'created_at']
        read_only_fields = ['id', 'created_at']
\`\`\`

## Validación personalizada

\`\`\`python
def validate_title(self, value):
    if len(value) < 5:
        raise serializers.ValidationError("Mínimo 5 caracteres.")
    return value.strip()
\`\`\`

## Relaciones anidadas

\`\`\`python
class ArticleSerializer(serializers.ModelSerializer):
    author = UserSerializer(read_only=True)
    tags   = TagSerializer(many=True, read_only=True)

    class Meta:
        model  = Article
        fields = ['id', 'title', 'author', 'tags', 'content']
\`\`\``);

      await this.makePage(l2_2, 'APIView y ViewSet', 1, 12, `# APIView vs ViewSet

## APIView — control total

\`\`\`python
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status

class ArticleListView(APIView):
    def get(self, request):
        articles   = Article.objects.filter(is_published=True)
        serializer = ArticleSerializer(articles, many=True)
        return Response(serializer.data)

    def post(self, request):
        serializer = ArticleSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        serializer.save(author=request.user)
        return Response(serializer.data, status=status.HTTP_201_CREATED)
\`\`\`

## ViewSet + Router — menos código

\`\`\`python
from rest_framework.viewsets import ModelViewSet
from rest_framework.routers  import DefaultRouter

class ArticleViewSet(ModelViewSet):
    queryset         = Article.objects.filter(is_published=True)
    serializer_class = ArticleSerializer

# urls.py
router = DefaultRouter()
router.register('articles', ArticleViewSet)
urlpatterns = router.urls
\`\`\`

> **Regla práctica**: usa \`APIView\` para lógica muy personalizada; usa \`ViewSet\` cuando el CRUD estándar cubre tus necesidades.`);

      await this.makePage(l3_1, 'JWT con SimpleJWT', 1, 10, `# Autenticación con JWT

## Configurar rutas

\`\`\`python
# config/urls.py
from rest_framework_simplejwt.views import TokenObtainPairView, TokenRefreshView

urlpatterns = [
    path('api/token/',         TokenObtainPairView.as_view()),
    path('api/token/refresh/', TokenRefreshView.as_view()),
]
\`\`\`

## Obtener token

\`\`\`bash
curl -X POST http://localhost:8000/api/token/ \\
  -H "Content-Type: application/json" \\
  -d '{"username": "admin", "password": "Admin123*"}'
\`\`\`

Respuesta:
\`\`\`json
{ "access": "eyJhbGci...", "refresh": "eyJhbGci..." }
\`\`\`

## Proteger una vista

\`\`\`python
from rest_framework.permissions import IsAuthenticated

class ProfileView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response({"user": request.user.username})
\`\`\``);
    }

    // ── Tutorial 2: React + TypeScript para backends ──────────────────────────
    const t2Slug = 'react-typescript-para-backend';
    const t2Exists = await this.coursesRepo.findOne({ where: { slug: t2Slug } });

    if (!t2Exists) {
      const course = await this.coursesRepo.save(this.coursesRepo.create({
        title: 'React + TypeScript para desarrolladores backend',
        slug: 'react-typescript-para-backend',
        description: 'Aprende React y TypeScript desde la perspectiva de alguien que ya sabe Python y Django. Consumo de APIs, estado y TanStack Query.',
        level: 'Intermedio',
        status: 'PUBLISHED',
      }));

      const s1 = await this.sectionsRepo.save(this.sectionsRepo.create({ course, title: 'Bases de React y TypeScript', order: 1, status: 'PUBLISHED' }));
      const l1 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s1, title: 'Por qué TypeScript sobre JavaScript', slug: 'por-que-typescript', summary: 'Ventajas de tipos estáticos en proyectos de mediano y gran porte.', order: 1, status: 'PUBLISHED' }));
      const l2 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s1, title: 'Componentes y props tipados', slug: 'componentes-y-props-tipados', summary: 'Define interfaces para props y evita errores en compilación.', order: 2, status: 'PUBLISHED' }));

      const s2 = await this.sectionsRepo.save(this.sectionsRepo.create({ course, title: 'Consumo de APIs REST', order: 2, status: 'PUBLISHED' }));
      const l3 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s2, title: 'Axios + TanStack Query', slug: 'axios-tanstack-query', summary: 'Configura cliente HTTP y maneja fetching, caché e invalidación.', order: 1, status: 'PUBLISHED' }));
      const l4 = await this.lessonsRepo.save(this.lessonsRepo.create({ section: s2, title: 'Autenticación con cookies HttpOnly', slug: 'autenticacion-cookies-httponly', summary: 'Implementa login seguro usando cookies en lugar de localStorage.', order: 2, status: 'PUBLISHED' }));

      await this.makePage(l1, 'Por qué TypeScript', 1, 8, `# Por qué TypeScript sobre JavaScript

Si vienes de Python, ya valoras los tipos. TypeScript le da eso a JavaScript — errores en compilación, no en producción.

## Error silencioso en JS vs. error explícito en TS

\`\`\`typescript
// JavaScript — error silencioso en runtime
function add(a, b) { return a + b; }
add("2", 3); // → "23"  (concatenación, no suma)

// TypeScript — error en compilación
function add(a: number, b: number): number { return a + b; }
add("2", 3); // Error: Argument of type 'string' is not assignable to 'number'
\`\`\`

## interface vs type

\`\`\`typescript
// interface — para objetos (extensible, preferido para props)
interface User {
  id:    string;
  name:  string;
  email: string;
  role?: 'admin' | 'student';  // opcional con ?
}

// type — para uniones y tipos complejos
type Status = 'DRAFT' | 'PUBLISHED' | 'ARCHIVED';
type ID     = string | number;
\`\`\``);

      await this.makePage(l2, 'Componentes tipados', 1, 10, `# Componentes y props tipados

## Props con interface

\`\`\`typescript
interface CourseCardProps {
  id:          string;
  title:       string;
  description: string;
  level?:      'Principiante' | 'Intermedio' | 'Avanzado';
  onClick:     (id: string) => void;
}

export function CourseCard({
  id, title, description,
  level = 'Principiante',
  onClick,
}: CourseCardProps) {
  return (
    <div onClick={() => onClick(id)}>
      <h3>{title}</h3>
      <p>{description}</p>
      <span>{level}</span>
    </div>
  );
}
\`\`\`

## useState tipado

\`\`\`typescript
const [user,  setUser]  = useState<User | null>(null);
const [count, setCount] = useState<number>(0);
const [items, setItems] = useState<string[]>([]);
\`\`\``);

      await this.makePage(l3, 'TanStack Query', 1, 12, `# Axios + TanStack Query

## Configurar cliente HTTP

\`\`\`typescript
// src/shared/api/http.ts
import axios from 'axios';

const http = axios.create({
  baseURL:         import.meta.env.VITE_API_BASE_URL,
  withCredentials: true,  // envía cookies HttpOnly
});

export default http;
\`\`\`

## useQuery para GET

\`\`\`typescript
import { useQuery } from '@tanstack/react-query';
import http from '../shared/api/http';

interface Course { id: string; title: string; slug: string; }

export function useCourses() {
  return useQuery({
    queryKey: ['courses'],
    queryFn:  () => http.get('/public/video-courses').then(r => r.data.data as Course[]),
    staleTime: 1000 * 60 * 5,
  });
}
\`\`\`

## useMutation para POST/PUT/DELETE

\`\`\`typescript
const mutation = useMutation({
  mutationFn: (data: Partial<Course>) =>
    data.id
      ? http.put(\`/courses/\${data.id}\`, data)
      : http.post('/courses', data),
  onSuccess: () => {
    queryClient.invalidateQueries({ queryKey: ['courses'] });
  },
});
\`\`\``);

      await this.makePage(l4, 'Cookies HttpOnly', 1, 10, `# Autenticación con cookies HttpOnly

## localStorage vs Cookie HttpOnly

| | localStorage | Cookie HttpOnly |
|---|---|---|
| XSS | ⚠ Vulnerable | ✅ Protegido |
| Acceso desde JS | Sí | No |
| Envío automático | No | Sí (same-origin) |

## Login — el backend hace el trabajo

\`\`\`typescript
async function login(email: string, password: string) {
  // El backend responde con:  Set-Cookie: jwt=...; HttpOnly; Secure; SameSite=Lax
  await http.post('/auth/login', { email, password });
  // La cookie queda almacenada automáticamente por el navegador
}
\`\`\`

## Verificar sesión al cargar la app

\`\`\`typescript
const { data: user } = useQuery({
  queryKey: ['me'],
  queryFn:  () => http.get('/user').then(r => r.data.data),
  retry:    false,
  staleTime: Infinity,
});
\`\`\``);
    }
  }

  // ── 5. Cursos en video ────────────────────────────────────────────────────────
  private async seedVideoCourses() {
    // ── Curso 1: Python y Django para principiantes ───────────────────────────
    const v1Slug = 'python-django-de-cero';
    const v1Exists = await this.videoCoursesRepo.findOne({ where: { slug: v1Slug } });

    if (!v1Exists) {
      const course = await this.videoCoursesRepo.save(this.videoCoursesRepo.create({
        title: 'Python y Django — De cero a tu primera API',
        slug: 'python-django-de-cero',
        description: 'Aprende Python moderno y construye tu primera API REST con Django. Ideal si vienes de JavaScript o no tienes experiencia en backend.',
        level: 'Principiante', status: 'PUBLISHED', thumbnail: null,
      }));

      const s1 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Fundamentos de Python', order: 1 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s1, order: 1, status: 'PUBLISHED',
        title: 'Introducción y configuración del entorno',
        slug: 'python-intro-entorno',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=_uQrJ0TkZlc',
        duration_seconds: 360, is_free_preview: true,
        markdown: `# Introducción a Python\n\nConfiguramos Python 3.11+, VS Code y creamos nuestro primer script.\n\n\`\`\`bash\npython --version  # Python 3.11.x\npip --version\n\`\`\``,
      }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s1, order: 2, status: 'PUBLISHED',
        title: 'Variables, tipos y estructuras de datos',
        slug: 'python-variables-tipos',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=rfscVS0vtbw',
        duration_seconds: 480, is_free_preview: false,
        markdown: `# Variables y tipos\n\n\`\`\`python\nname  = "Francisco"\nstack = ["Django", "React", "PostgreSQL"]\nperson = {"name": "Francisco", "role": "dev"}\n\`\`\``,
      }));

      const s2 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Django y modelos', order: 2 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s2, order: 1, status: 'PUBLISHED',
        title: 'Tu primer proyecto Django',
        slug: 'primer-proyecto-django',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=rHux0gMZ3Eg',
        duration_seconds: 540, is_free_preview: false,
        markdown: `# Primer proyecto Django\n\n\`\`\`bash\ndjango-admin startproject config .\npython manage.py startapp api\npython manage.py runserver\n\`\`\``,
      }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s2, order: 2, status: 'PUBLISHED',
        title: 'Modelos y migraciones',
        slug: 'django-modelos-migraciones',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=F5mRW0jo-U4',
        duration_seconds: 600, is_free_preview: false,
        markdown: `# Modelos y migraciones\n\n\`\`\`python\nclass Article(models.Model):\n    title      = models.CharField(max_length=200)\n    content    = models.TextField()\n    created_at = models.DateTimeField(auto_now_add=True)\n\`\`\`\n\n\`\`\`bash\npython manage.py makemigrations\npython manage.py migrate\n\`\`\``,
      }));

      const s3 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Django REST Framework', order: 3 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s3, order: 1, status: 'PUBLISHED',
        title: 'Serializers y tu primera API',
        slug: 'drf-serializers-primera-api',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=i5JykvxUk_A',
        duration_seconds: 660, is_free_preview: false,
        markdown: `# Primera API con DRF\n\n\`\`\`python\nclass ArticleSerializer(serializers.ModelSerializer):\n    class Meta:\n        model  = Article\n        fields = '__all__'\n\nclass ArticleViewSet(viewsets.ModelViewSet):\n    queryset         = Article.objects.all()\n    serializer_class = ArticleSerializer\n\`\`\``,
      }));
    }

    // ── Curso 2: React + TypeScript Intermedio ────────────────────────────────
    const v2Slug = 'react-typescript-intermedio';
    const v2Exists = await this.videoCoursesRepo.findOne({ where: { slug: v2Slug } });

    if (!v2Exists) {
      const course = await this.videoCoursesRepo.save(this.videoCoursesRepo.create({
        title: 'React + TypeScript — Nivel intermedio',
        slug: 'react-typescript-intermedio',
        description: 'Hooks avanzados, TanStack Query, React Router v6, formularios con validación y patrones de componentes en proyectos reales.',
        level: 'Intermedio', status: 'PUBLISHED', thumbnail: null,
      }));

      const s1 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Hooks avanzados', order: 1 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s1, order: 1, status: 'PUBLISHED',
        title: 'useReducer y useContext — estado global sin Redux',
        slug: 'usereducer-usecontext',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=RZPAQV7JvNU',
        duration_seconds: 720, is_free_preview: true,
        markdown: `# useReducer y useContext\n\n\`\`\`typescript\ntype Action = { type: 'SET_USER'; payload: User } | { type: 'CLEAR_USER' };\n\nfunction authReducer(state: AuthState, action: Action): AuthState {\n  switch (action.type) {\n    case 'SET_USER':   return { ...state, user: action.payload };\n    case 'CLEAR_USER': return { user: null, isAuth: false };\n    default:           return state;\n  }\n}\n\`\`\``,
      }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s1, order: 2, status: 'PUBLISHED',
        title: 'useMemo y useCallback — rendimiento',
        slug: 'usememo-usecallback',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=THL1OPn72vo',
        duration_seconds: 540, is_free_preview: false,
        markdown: `# useMemo y useCallback\n\n\`\`\`typescript\nconst filtered = useMemo(\n  () => courses.filter(c => c.level === level),\n  [courses, level]\n);\n\nconst handleDelete = useCallback(\n  (id: string) => deleteMutation.mutate(id),\n  [deleteMutation]\n);\n\`\`\``,
      }));

      const s2 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Routing y lazy loading', order: 2 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s2, order: 1, status: 'PUBLISHED',
        title: 'React Router v6 — rutas anidadas y protegidas',
        slug: 'react-router-v6-rutas-protegidas',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=59IXY5IDrBA',
        duration_seconds: 660, is_free_preview: false,
        markdown: `# React Router v6\n\n\`\`\`typescript\nexport function RequireAuth() {\n  const { user, isLoading } = useAuth();\n  if (isLoading) return <Spinner />;\n  if (!user)     return <Navigate to="/login" replace />;\n  return <Outlet />;\n}\n\`\`\``,
      }));

      const s3 = await this.videoSectionsRepo.save(this.videoSectionsRepo.create({ course, title: 'Formularios y validación', order: 3 }));
      await this.videoLessonsRepo.save(this.videoLessonsRepo.create({
        section: s3, order: 1, status: 'PUBLISHED',
        title: 'Formularios controlados con TypeScript',
        slug: 'formularios-controlados-typescript',
        video_type: 'youtube', video_url: 'https://www.youtube.com/watch?v=SdzMBWT2CDQ',
        duration_seconds: 480, is_free_preview: false,
        markdown: `# Formularios controlados\n\n\`\`\`typescript\ninterface LoginForm { email: string; password: string; }\n\nconst [form, setForm] = useState<LoginForm>({ email: '', password: '' });\n\nfunction handleSubmit(e: React.FormEvent) {\n  e.preventDefault();\n  loginMutation.mutate(form);\n}\n\`\`\``,
      }));
    }
  }

  // ── 6. Recursos ───────────────────────────────────────────────────────────────
  private async seedResources() {
    if ((await this.resourcesRepo.count()) > 0) return;

    const resources = [
      // ── Herramientas ─────────────────────────────────────────────────────────
      { title: 'Visual Studio Code', description: 'El editor más popular para desarrollo web. Soporte nativo para TypeScript, Python, Java y extensiones para cada framework.', type: ResourceType.TOOL, url: 'https://code.visualstudio.com/', tags: ['Editor', 'IDE', 'TypeScript', 'Python'], is_free: true, is_published: true, order: 0 },
      { title: 'Postman', description: 'Cliente HTTP para probar y documentar APIs REST. Imprescindible al trabajar con Django REST Framework, NestJS o Spring Boot.', type: ResourceType.TOOL, url: 'https://www.postman.com/', tags: ['API', 'REST', 'Testing'], is_free: true, is_published: true, order: 1 },
      { title: 'TablePlus', description: 'GUI para PostgreSQL, MySQL, MSSQL y MongoDB. Ideal para inspeccionar modelos en desarrollo sin escribir SQL a mano.', type: ResourceType.TOOL, url: 'https://tableplus.com/', tags: ['PostgreSQL', 'Database', 'GUI'], is_free: true, is_published: true, order: 2 },
      { title: 'Docker Desktop', description: 'Contenedores para aislar entornos de desarrollo. Elimina el "en mi máquina funciona" con Docker Compose para backend + base de datos.', type: ResourceType.TOOL, url: 'https://www.docker.com/products/docker-desktop/', tags: ['Docker', 'DevOps', 'Contenedores'], is_free: true, is_published: true, order: 3 },
      { title: 'IntelliJ IDEA', description: 'El IDE de referencia para Java y Spring Boot. Refactoring inteligente, soporte completo para Maven/Gradle y debugging avanzado.', type: ResourceType.TOOL, url: 'https://www.jetbrains.com/idea/', tags: ['Java', 'Spring Boot', 'IDE'], is_free: false, is_published: true, order: 4 },

      // ── Libros ───────────────────────────────────────────────────────────────
      { title: 'Two Scoops of Django', description: 'El libro de referencia para buenas prácticas en Django. Estructura de proyectos, seguridad, testing y deployment en producción.', type: ResourceType.BOOK, url: 'https://www.feldroy.com/books/two-scoops-of-django-3-x', tags: ['Django', 'Python', 'Best Practices'], is_free: false, is_published: true, order: 5 },
      { title: 'Fluent Python (2da Ed.)', description: 'La guía definitiva para Python idiomático y eficiente. Data model, tipado, async, generators y mucho más.', type: ResourceType.BOOK, url: 'https://www.oreilly.com/library/view/fluent-python-2nd/9781492056348/', tags: ['Python', 'Avanzado'], is_free: false, is_published: true, order: 6 },
      { title: 'Spring Boot in Action', description: 'Construye aplicaciones Spring Boot desde cero. Configuración automática, seguridad, testing y deploy en producción.', type: ResourceType.BOOK, url: 'https://www.manning.com/books/spring-boot-in-action', tags: ['Java', 'Spring Boot', 'Backend'], is_free: false, is_published: true, order: 7 },
      { title: 'Learning TypeScript', description: 'Introducción práctica a TypeScript para quienes ya conocen JavaScript. Tipos, clases, generics y configuración de tsconfig.', type: ResourceType.BOOK, url: 'https://www.oreilly.com/library/view/learning-typescript/9781098110321/', tags: ['TypeScript', 'JavaScript'], is_free: false, is_published: true, order: 8 },

      // ── Cursos externos ───────────────────────────────────────────────────────
      { title: 'CS50P — Introduction to Programming with Python (Harvard)', description: 'El curso de Python de Harvard. Gratuito, riguroso y con certificado. El mejor punto de partida para aprender Python desde cero.', type: ResourceType.COURSE, url: 'https://cs50.harvard.edu/python/', tags: ['Python', 'Principiante', 'Harvard'], is_free: true, is_published: true, order: 9 },
      { title: 'AWS: Building Modern Python Applications on AWS', description: 'Curso oficial de AWS para construir aplicaciones serverless con Python: Lambda, API Gateway, DynamoDB y S3. Base para la certificación.', type: ResourceType.COURSE, url: 'https://aws.amazon.com/training/', tags: ['AWS', 'Python', 'Lambda', 'Serverless'], is_free: false, is_published: true, order: 10 },
      { title: 'The Odin Project — Full Stack JavaScript', description: 'Currículo open source completo para aprender desarrollo web full-stack con JavaScript, Node.js y React.', type: ResourceType.COURSE, url: 'https://www.theodinproject.com/', tags: ['JavaScript', 'React', 'Node.js'], is_free: true, is_published: true, order: 11 },

      // ── Documentación / Referencias ───────────────────────────────────────────
      { title: 'Django REST Framework — Documentación oficial', description: 'Documentación oficial de DRF. Completa, con ejemplos claros de serializers, views, autenticación y permisos.', type: ResourceType.LINK, url: 'https://www.django-rest-framework.org/', tags: ['Django', 'REST', 'Documentación'], is_free: true, is_published: true, order: 12 },
      { title: 'Spring Boot Reference Documentation', description: 'Documentación oficial de Spring Boot. Todo sobre auto-configuración, starters, actuator, seguridad y testing.', type: ResourceType.LINK, url: 'https://docs.spring.io/spring-boot/docs/current/reference/htmlsingle/', tags: ['Java', 'Spring Boot', 'Documentación'], is_free: true, is_published: true, order: 13 },
      { title: 'TanStack Query Docs', description: 'Documentación oficial de TanStack Query. Fetching, caching, mutaciones y optimistic updates con React.', type: ResourceType.LINK, url: 'https://tanstack.com/query/latest', tags: ['React', 'TanStack Query', 'Documentación'], is_free: true, is_published: true, order: 14 },
      { title: 'Roadmap.sh — Backend Developer', description: 'Mapa visual con todas las tecnologías y conceptos que un desarrollador backend debería conocer en 2025.', type: ResourceType.LINK, url: 'https://roadmap.sh/backend', tags: ['Backend', 'Roadmap', 'Carrera'], is_free: true, is_published: true, order: 15 },
      { title: 'NestJS Documentation', description: 'Documentación oficial de NestJS. Módulos, controladores, guards, interceptors, TypeORM y mucho más.', type: ResourceType.LINK, url: 'https://docs.nestjs.com/', tags: ['NestJS', 'Node.js', 'TypeScript', 'Documentación'], is_free: true, is_published: true, order: 16 },

      // ── Videos ────────────────────────────────────────────────────────────────
      { title: 'Traversy Media — Django Crash Course', description: 'Tutorial intensivo de Django: modelos, vistas, templates y autenticación. Excelente repaso en pocas horas.', type: ResourceType.VIDEO, url: 'https://www.youtube.com/watch?v=e1IyzVyrLSU', tags: ['Django', 'Python', 'Tutorial'], is_free: true, is_published: true, order: 17 },
      { title: 'Amigoscode — Spring Boot Tutorial', description: 'Tutorial completo de Spring Boot con Java: REST API, JPA, seguridad con Spring Security y deploy.', type: ResourceType.VIDEO, url: 'https://www.youtube.com/watch?v=9SGDpanrc8U', tags: ['Java', 'Spring Boot', 'Tutorial'], is_free: true, is_published: true, order: 18 },
    ];

    for (const r of resources) {
      const exists = await this.resourcesRepo.findOne({ where: { title: r.title } });
      if (!exists) {
        await this.resourcesRepo.save(this.resourcesRepo.create(r));
      }
    }
  }

  /** Base React de referencia: CRUD completo de "Tareas" contra la API real
   *  `/todo-api/todos` (fetch real, sin datos hardcodeados), con router (hash) + menú
   *  de navegación, y 2 pantallas separadas para ejercicios de lógica (promedio y
   *  búsqueda) — mismo espíritu que el punto de partida de los exámenes de Flutter. */
  private buildReactBaseCrudFiles(): PlaygroundTemplate['files'] {
    const routerTsx = [
      "import { useEffect, useState, type MouseEvent, type ReactNode } from 'react';",
      '',
      '/** Router mínimo basado en el hash de la URL (#/ruta), sin dependencias externas. */',
      'function normalize(hash: string) {',
      "  const path = hash.replace(/^#/, '');",
      "  return path === '' ? '/' : path;",
      '}',
      '',
      'export function useHashPath(): string {',
      '  const [path, setPath] = useState(() => normalize(window.location.hash));',
      '',
      '  useEffect(() => {',
      '    function onHashChange() {',
      '      setPath(normalize(window.location.hash));',
      '    }',
      "    window.addEventListener('hashchange', onHashChange);",
      "    return () => window.removeEventListener('hashchange', onHashChange);",
      '  }, []);',
      '',
      '  return path;',
      '}',
      '',
      'interface LinkProps {',
      '  to: string;',
      '  className?: string;',
      '  children: ReactNode;',
      '}',
      '',
      'export function Link({ to, className, children }: LinkProps) {',
      '  // Nota: algunos navegadores no disparan "hashchange" para navegación por hash',
      '  // dentro de iframes en sandbox (como el preview de este Playground), así que',
      '  // actualizamos el hash y disparamos el evento manualmente para no depender de eso.',
      '  function handleClick(e: MouseEvent<HTMLAnchorElement>) {',
      '    e.preventDefault();',
      '    if (window.location.hash !== `#${to}`) {',
      '      window.location.hash = to;',
      '    }',
      "    window.dispatchEvent(new HashChangeEvent('hashchange'));",
      '  }',
      '',
      '  return (',
      '    <a href={`#${to}`} className={className} onClick={handleClick}>',
      '      {children}',
      '    </a>',
      '  );',
      '}',
      '',
    ].join('\n');

    const stylesCss = [
      ':root {',
      '  --bg: #f4f5fb;',
      '  --surface: #ffffff;',
      '  --border: #e2e4f3;',
      '  --text: #1e1b3a;',
      '  --text-muted: #6b7280;',
      '  --primary: #4f46e5;',
      '  --primary-dark: #4338ca;',
      '  --radius: 12px;',
      '  --shadow: 0 1px 3px rgba(30, 27, 58, 0.08), 0 1px 2px rgba(30, 27, 58, 0.06);',
      '}',
      '',
      '* { box-sizing: border-box; }',
      '',
      'body {',
      '  margin: 0;',
      "  font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;",
      '  background: var(--bg);',
      '  color: var(--text);',
      '}',
      '',
      '.app-shell { min-height: 100vh; display: flex; flex-direction: column; }',
      '',
      '.navbar {',
      '  display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap;',
      '  gap: 12px; padding: 14px 24px; background: linear-gradient(135deg, #312e81, #4f46e5);',
      '  color: #fff; box-shadow: var(--shadow);',
      '}',
      '.brand { font-weight: 700; font-size: 1.05rem; letter-spacing: 0.02em; }',
      '.nav-links { display: flex; gap: 6px; flex-wrap: wrap; }',
      '.nav-link {',
      '  color: rgba(255, 255, 255, 0.85); text-decoration: none; padding: 8px 14px;',
      '  border-radius: 999px; font-size: 0.85rem; font-weight: 500;',
      '  transition: background 0.15s ease, color 0.15s ease;',
      '}',
      '.nav-link:hover { background: rgba(255, 255, 255, 0.12); color: #fff; }',
      '.nav-link.active { background: #fff; color: var(--primary-dark); }',
      '',
      '.content { flex: 1; padding: 24px; max-width: 720px; margin: 0 auto; width: 100%; }',
      '.page-title { margin: 0 0 16px; font-size: 1.4rem; }',
      '.card {',
      '  background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius);',
      '  box-shadow: var(--shadow); padding: 18px 20px; margin-bottom: 16px;',
      '}',
      '.field { display: flex; flex-direction: column; gap: 4px; margin-bottom: 12px; }',
      '.field label { font-size: 0.8rem; font-weight: 600; color: var(--text-muted); }',
      '.field input { padding: 9px 12px; border: 1px solid var(--border); border-radius: 8px; font-size: 0.9rem; }',
      '.toggle-row { flex-direction: row; align-items: center; gap: 8px; }',
      '.btn {',
      '  border: none; background: var(--primary); color: #fff; padding: 9px 18px; border-radius: 8px;',
      '  font-size: 0.85rem; font-weight: 600; cursor: pointer; margin-right: 8px;',
      '}',
      '.btn:hover { background: var(--primary-dark); }',
      '.list { list-style: none; padding: 0; margin: 12px 0 0; display: flex; flex-direction: column; gap: 8px; }',
      '.list li { background: var(--surface); border: 1px solid var(--border); border-radius: 8px; padding: 10px 14px; }',
      '',
    ].join('\n');

    const todoModelTs = [
      'export interface Todo {',
      '  id: string;',
      '  nombre: string;',
      '  hecho: boolean;',
      '  duracion: number;',
      '  presupuesto: number;',
      '}',
      '',
    ].join('\n');

    const todoApiTs = [
      "import type { Todo } from '../models/todo';",
      '',
      `const API_URL = '${resolveApiUrl()}/api/todo-api/todos';`,
      '',
      'export async function fetchTodos(): Promise<Todo[]> {',
      '  const res = await fetch(API_URL);',
      '  return res.json();',
      '}',
      '',
      "export async function createTodo(data: Omit<Todo, 'id'>): Promise<Todo> {",
      '  const res = await fetch(API_URL, {',
      "    method: 'POST',",
      "    headers: { 'Content-Type': 'application/json' },",
      '    body: JSON.stringify(data),',
      '  });',
      '  return res.json();',
      '}',
      '',
      "export async function updateTodo(id: string, data: Omit<Todo, 'id'>): Promise<Todo> {",
      '  const res = await fetch(`${API_URL}/${id}`, {',
      "    method: 'PATCH',",
      "    headers: { 'Content-Type': 'application/json' },",
      '    body: JSON.stringify(data),',
      '  });',
      '  return res.json();',
      '}',
      '',
      'export async function deleteTodo(id: string): Promise<void> {',
      "  await fetch(`${API_URL}/${id}`, { method: 'DELETE' });",
      '}',
      '',
    ].join('\n');

    const todoCrudPageTsx = [
      "import { useEffect, useState, type FormEvent } from 'react';",
      "import type { Todo } from '../models/todo';",
      "import { fetchTodos, createTodo, updateTodo, deleteTodo } from '../api/todoApi';",
      '',
      "const EMPTY = { nombre: '', hecho: false, duracion: 0, presupuesto: 0 };",
      '',
      'export function TodoCrudPage() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      '  const [loading, setLoading] = useState(true);',
      '  const [editingId, setEditingId] = useState<string | null>(null);',
      '  const [form, setForm] = useState(EMPTY);',
      '',
      '  function load() {',
      '    setLoading(true);',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }',
      '',
      '  useEffect(() => {',
      '    load();',
      '  }, []);',
      '',
      '  function startCreate() {',
      '    setEditingId(null);',
      '    setForm(EMPTY);',
      '  }',
      '',
      '  function startEdit(todo: Todo) {',
      '    setEditingId(todo.id);',
      '    setForm({ nombre: todo.nombre, hecho: todo.hecho, duracion: todo.duracion, presupuesto: todo.presupuesto });',
      '  }',
      '',
      '  async function handleSubmit(e: FormEvent) {',
      '    e.preventDefault();',
      "    if (form.nombre.trim() === '') return;",
      '    if (editingId) {',
      '      await updateTodo(editingId, form);',
      '    } else {',
      '      await createTodo(form);',
      '    }',
      '    setEditingId(null);',
      '    setForm(EMPTY);',
      '    load();',
      '  }',
      '',
      '  async function handleDelete(id: string) {',
      '    await deleteTodo(id);',
      '    load();',
      '  }',
      '',
      '  return (',
      '    <div className="page">',
      '      <h2 className="page-title">Tareas (CRUD contra /todo-api/todos)</h2>',
      '      <form className="card" onSubmit={handleSubmit}>',
      '        <div className="field">',
      '          <label htmlFor="nombre">Nombre</label>',
      '          <input id="nombre" value={form.nombre} onChange={(e) => setForm({ ...form, nombre: e.target.value })} />',
      '        </div>',
      '        <div className="field">',
      '          <label htmlFor="duracion">Duración (min)</label>',
      '          <input id="duracion" type="number" value={form.duracion} onChange={(e) => setForm({ ...form, duracion: Number(e.target.value) })} />',
      '        </div>',
      '        <div className="field">',
      '          <label htmlFor="presupuesto">Presupuesto</label>',
      '          <input id="presupuesto" type="number" value={form.presupuesto} onChange={(e) => setForm({ ...form, presupuesto: Number(e.target.value) })} />',
      '        </div>',
      '        <div className="field toggle-row">',
      '          <label htmlFor="hecho">Hecho</label>',
      '          <input id="hecho" type="checkbox" checked={form.hecho} onChange={(e) => setForm({ ...form, hecho: e.target.checked })} />',
      '        </div>',
      '        <button className="btn" type="submit">{editingId ? \'Guardar cambios\' : \'Agregar tarea\'}</button>',
      '        {editingId && <button className="btn" type="button" onClick={startCreate}>Cancelar edición</button>}',
      '      </form>',
      '',
      '      {loading ? (',
      '        <p>Cargando...</p>',
      '      ) : (',
      '        <ul className="list" data-testid="lista-tareas">',
      '          {todos.map((todo) => (',
      '            <li key={todo.id}>',
      '              <strong>{todo.nombre}</strong> — {todo.duracion} min · {todo.presupuesto} · {todo.hecho ? \'hecho\' : \'pendiente\'}',
      '              <button className="btn" onClick={() => startEdit(todo)}>Editar</button>',
      '              <button className="btn" onClick={() => handleDelete(todo.id)}>Eliminar</button>',
      '            </li>',
      '          ))}',
      '        </ul>',
      '      )}',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n');

    const todoStat1PageTsx = [
      "import { useEffect, useState } from 'react';",
      "import type { Todo } from '../models/todo';",
      "import { fetchTodos } from '../api/todoApi';",
      '',
      '/** Ejercicio de lógica de ejemplo: promedio de duración de las tareas. */',
      'export function TodoStat1Page() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      '  const [loading, setLoading] = useState(true);',
      '',
      '  useEffect(() => {',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }, []);',
      '',
      '  const promedio = todos.length',
      '    ? todos.reduce((sum, t) => sum + t.duracion, 0) / todos.length',
      '    : 0;',
      '',
      '  return (',
      '    <div className="page">',
      '      <h2 className="page-title">Ejercicio de lógica: promedio de duración</h2>',
      '      <div className="card">',
      '        {loading ? <p>Cargando...</p> : (',
      '          <p data-testid="promedio-duracion">Promedio de duración: {promedio.toFixed(1)} min ({todos.length} tareas)</p>',
      '        )}',
      '      </div>',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n');

    const todoStat2PageTsx = [
      "import { useEffect, useState } from 'react';",
      "import type { Todo } from '../models/todo';",
      "import { fetchTodos } from '../api/todoApi';",
      '',
      '/** Ejercicio de lógica de ejemplo: búsqueda de tareas por nombre. */',
      'export function TodoStat2Page() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      "  const [filtro, setFiltro] = useState('');",
      '  const [loading, setLoading] = useState(true);',
      '',
      '  useEffect(() => {',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }, []);',
      '',
      '  const resultados = todos.filter((t) => t.nombre.toLowerCase().includes(filtro.toLowerCase()));',
      '',
      '  return (',
      '    <div className="page">',
      '      <h2 className="page-title">Ejercicio de lógica: búsqueda de tareas</h2>',
      '      <div className="card">',
      '        <div className="field">',
      '          <label htmlFor="filtro">Buscar</label>',
      '          <input id="filtro" value={filtro} onChange={(e) => setFiltro(e.target.value)} />',
      '        </div>',
      '        {loading ? <p>Cargando...</p> : (',
      '          <>',
      '            <p data-testid="contador-resultados">{resultados.length} resultado(s)</p>',
      '            <ul className="list">',
      '              {resultados.map((t) => <li key={t.id}>{t.nombre}</li>)}',
      '            </ul>',
      '          </>',
      '        )}',
      '      </div>',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n');

    const appTsx = [
      "import './styles.css';",
      "import { useHashPath, Link } from './router';",
      "import { TodoCrudPage } from './pages/TodoCrudPage';",
      "import { TodoStat1Page } from './pages/TodoStat1Page';",
      "import { TodoStat2Page } from './pages/TodoStat2Page';",
      '',
      'const NAV_ITEMS = [',
      "  { to: '/', label: 'Inicio' },",
      "  { to: '/tareas', label: 'Tareas' },",
      "  { to: '/promedio', label: 'Promedio' },",
      "  { to: '/busqueda', label: 'Búsqueda' },",
      '];',
      '',
      'function HomePage() {',
      '  return (',
      '    <div className="page">',
      '      <h2 className="page-title">Base React — CRUD de Tareas</h2>',
      '      <div className="card">',
      '        <p>',
      '          Usá el menú de arriba para navegar. Este proyecto es un CRUD completo y funcional',
      '          contra una API real (<code>/todo-api/todos</code>), pensado como punto de partida',
      '          para armar el mismo patrón contra otra API (por ejemplo la de tu propio examen).',
      '        </p>',
      '      </div>',
      '    </div>',
      '  );',
      '}',
      '',
      'export function App() {',
      '  const path = useHashPath();',
      '',
      '  let content;',
      '  switch (path) {',
      "    case '/tareas':",
      '      content = <TodoCrudPage />;',
      '      break;',
      "    case '/promedio':",
      '      content = <TodoStat1Page />;',
      '      break;',
      "    case '/busqueda':",
      '      content = <TodoStat2Page />;',
      '      break;',
      '    default:',
      '      content = <HomePage />;',
      '  }',
      '',
      '  return (',
      '    <div className="app-shell">',
      '      <header className="navbar">',
      '        <span className="brand">Base React — Tareas</span>',
      '        <nav className="nav-links">',
      '          {NAV_ITEMS.map((item) => (',
      '            <Link key={item.to} to={item.to} className={`nav-link ${path === item.to ? \'active\' : \'\'}`}>',
      '              {item.label}',
      '            </Link>',
      '          ))}',
      '        </nav>',
      '      </header>',
      '      <main className="content">{content}</main>',
      '    </div>',
      '  );',
      '}',
      '',
    ].join('\n');

    const mainTsx = [
      "import React from 'react';",
      "import ReactDOM from 'react-dom/client';",
      "import { App } from './App';",
      '',
      "ReactDOM.createRoot(document.getElementById('root')!).render(",
      '  <React.StrictMode>',
      '    <App />',
      '  </React.StrictMode>,',
      ');',
      '',
    ].join('\n');

    return [
      { name: 'src', path: '/src', is_folder: true, content: '' },
      { name: 'main.tsx', path: '/src/main.tsx', is_folder: false, content: mainTsx },
      { name: 'App.tsx', path: '/src/App.tsx', is_folder: false, content: appTsx },
      { name: 'router.tsx', path: '/src/router.tsx', is_folder: false, content: routerTsx },
      { name: 'styles.css', path: '/src/styles.css', is_folder: false, content: stylesCss },
      { name: 'models', path: '/src/models', is_folder: true, content: '' },
      { name: 'todo.ts', path: '/src/models/todo.ts', is_folder: false, content: todoModelTs },
      { name: 'api', path: '/src/api', is_folder: true, content: '' },
      { name: 'todoApi.ts', path: '/src/api/todoApi.ts', is_folder: false, content: todoApiTs },
      { name: 'pages', path: '/src/pages', is_folder: true, content: '' },
      { name: 'TodoCrudPage.tsx', path: '/src/pages/TodoCrudPage.tsx', is_folder: false, content: todoCrudPageTsx },
      { name: 'TodoStat1Page.tsx', path: '/src/pages/TodoStat1Page.tsx', is_folder: false, content: todoStat1PageTsx },
      { name: 'TodoStat2Page.tsx', path: '/src/pages/TodoStat2Page.tsx', is_folder: false, content: todoStat2PageTsx },
    ];
  }

  /** Base React Native de referencia: mismo CRUD de "Tareas" contra `/todo-api/todos`, pero en
   *  un único `App.tsx` (Expo Snack, vía el preview embed, sólo lee ese archivo) con navegación
   *  por estado interno (pantallas: Inicio/Tareas/Promedio/Búsqueda) a modo de "menú". */
  private buildReactNativeBaseCrudFiles(): PlaygroundTemplate['files'] {
    const todoModelTs = [
      '/** Modelo de datos: forma de una tarea (separado del resto de la lógica). */',
      'export interface Todo {',
      '  id: string;',
      '  nombre: string;',
      '  hecho: boolean;',
      '  duracion: number;',
      '  presupuesto: number;',
      '}',
      '',
    ].join('\n');

    const apiTs = [
      "import { Todo } from './models/Todo';",
      '',
      'export type { Todo };',
      '',
      `const API_URL = '${resolveApiUrl()}/api/todo-api/todos';`,
      '',
      'export async function fetchTodos(): Promise<Todo[]> {',
      '  const res = await fetch(API_URL);',
      '  return res.json();',
      '}',
      '',
      "export async function createTodo(data: Omit<Todo, 'id'>): Promise<Todo> {",
      '  const res = await fetch(API_URL, {',
      "    method: 'POST',",
      "    headers: { 'Content-Type': 'application/json' },",
      '    body: JSON.stringify(data),',
      '  });',
      '  return res.json();',
      '}',
      '',
      "export async function updateTodo(id: string, data: Omit<Todo, 'id'>): Promise<Todo> {",
      '  const res = await fetch(`${API_URL}/${id}`, {',
      "    method: 'PATCH',",
      "    headers: { 'Content-Type': 'application/json' },",
      '    body: JSON.stringify(data),',
      '  });',
      '  return res.json();',
      '}',
      '',
      'export async function deleteTodo(id: string): Promise<void> {',
      "  await fetch(`${API_URL}/${id}`, { method: 'DELETE' });",
      '}',
      '',
    ].join('\n');

    const stylesTs = [
      "import { StyleSheet } from 'react-native';",
      '',
      'export const styles = StyleSheet.create({',
      "  app: { flex: 1, backgroundColor: '#f4f5fb' },",
      '  menu: {',
      "    flexDirection: 'row', flexWrap: 'wrap', backgroundColor: '#4338ca',",
      '    paddingTop: 40, paddingBottom: 10, paddingHorizontal: 10, gap: 6,',
      '  },',
      '  menuBtn: { paddingVertical: 6, paddingHorizontal: 12, borderRadius: 999 },',
      "  menuBtnActive: { backgroundColor: '#ffffff' },",
      "  menuBtnText: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600' },",
      "  menuBtnTextActive: { color: '#4338ca' },",
      '  content: { flex: 1, padding: 16 },',
      '  card: {',
      "    backgroundColor: '#ffffff', borderRadius: 12, padding: 16, marginBottom: 12,",
      "    borderWidth: 1, borderColor: '#e2e4f3',",
      '  },',
      "  title: { fontSize: 18, fontWeight: '700', marginBottom: 10 },",
      '  input: {',
      "    borderWidth: 1, borderColor: '#e2e4f3', borderRadius: 8, padding: 10, marginBottom: 10,",
      '  },',
      "  row: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10 },",
      '  btn: {',
      "    backgroundColor: '#4f46e5', borderRadius: 8, paddingVertical: 10, alignItems: 'center',",
      '    marginBottom: 12,',
      '  },',
      '  btnSmall: {',
      "    backgroundColor: '#4f46e5', borderRadius: 8, paddingVertical: 6, paddingHorizontal: 10,",
      '    marginRight: 8, marginTop: 6,',
      '  },',
      "  btnText: { color: '#fff', fontWeight: '600' },",
      '  listItem: {',
      "    borderTopWidth: 1, borderTopColor: '#e2e4f3', paddingVertical: 10,",
      "    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',",
      '  },',
      '  listItemText: { fontSize: 13, flex: 1, marginRight: 8 },',
      '  listContainer: { flex: 1 },',
      '  fab: {',
      "    position: 'absolute', right: 16, bottom: 16, width: 56, height: 56, borderRadius: 28,",
      "    backgroundColor: '#4f46e5', alignItems: 'center', justifyContent: 'center',",
      "    shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 4,",
      '    shadowOffset: { width: 0, height: 2 }, elevation: 4,',
      '  },',
      "  fabText: { color: '#fff', fontSize: 28, fontWeight: '700', lineHeight: 30 },",
      '  formHeader: {',
      "    flexDirection: 'row', alignItems: 'center', marginBottom: 10, gap: 8,",
      '  },',
      '  backBtn: { padding: 4 },',
      "  backBtnText: { color: '#4f46e5', fontSize: 20, fontWeight: '700' },",
      '  iconBtn: {',
      "    width: 34, height: 34, borderRadius: 8, alignItems: 'center', justifyContent: 'center',",
      '    marginLeft: 8,',
      '  },',
      "  iconBtnEdit: { backgroundColor: '#4f46e5' },",
      "  iconBtnDelete: { backgroundColor: '#dc2626' },",
      "  iconBtnText: { color: '#fff', fontSize: 15 },",
      '});',
      '',
    ].join('\n');

    const buttonTsx = [
      "import { Text, TouchableOpacity, TouchableOpacityProps } from 'react-native';",
      "import { styles } from '../styles';",
      '',
      'interface ButtonProps extends TouchableOpacityProps {',
      '  label: string;',
      '  /** Variante compacta para acciones en línea (editar/eliminar en una fila). */',
      '  small?: boolean;',
      '}',
      '',
      '/** Componente reutilizable: botón con el mismo estilo en toda la app. */',
      'export function Button({ label, small, style, ...rest }: ButtonProps) {',
      '  return (',
      '    <TouchableOpacity style={[small ? styles.btnSmall : styles.btn, style]} {...rest}>',
      '      <Text style={styles.btnText}>{label}</Text>',
      '    </TouchableOpacity>',
      '  );',
      '}',
      '',
    ].join('\n');

    const cardTsx = [
      "import { View, Text, ViewProps } from 'react-native';",
      "import { styles } from '../styles';",
      '',
      'interface CardProps extends ViewProps {',
      '  title: string;',
      '}',
      '',
      '/** Componente reutilizable: tarjeta blanca con título, usada por todas las pantallas. */',
      'export function Card({ title, children, style, ...rest }: CardProps) {',
      '  return (',
      '    <View style={[styles.card, style]} {...rest}>',
      '      <Text style={styles.title}>{title}</Text>',
      '      {children}',
      '    </View>',
      '  );',
      '}',
      '',
    ].join('\n');

    const floatingActionButtonTsx = [
      "import { Text, TouchableOpacity } from 'react-native';",
      "import { styles } from '../styles';",
      '',
      '/**',
      ' * Botón circular flotante (FAB) sobre la lista, para navegar a la pantalla',
      ' * de "nuevo registro". Reutilizable por cualquier pantalla con lista + form.',
      ' */',
      'export function FloatingActionButton({ onPress }: { onPress: () => void }) {',
      '  return (',
      '    <TouchableOpacity style={styles.fab} onPress={onPress} accessibilityLabel="Agregar">',
      '      <Text style={styles.fabText}>+</Text>',
      '    </TouchableOpacity>',
      '  );',
      '}',
      '',
    ].join('\n');

    const tareasFormTsx = [
      "import { useState } from 'react';",
      "import { View, Text, TextInput, Switch, TouchableOpacity } from 'react-native';",
      "import { Todo } from '../api';",
      "import { Button } from '../components/Button';",
      "import { styles } from '../styles';",
      '',
      'interface TareasFormProps {',
      '  editing: Todo | null;',
      "  onSubmit: (data: Omit<Todo, 'id'>) => void;",
      '  /** Vuelve a la lista sin guardar (botón "←" del encabezado). */',
      '  onCancel: () => void;',
      '}',
      '',
      '/**',
      ' * Formulario de alta/edición de una tarea — pantalla separada de la lista',
      ' * (TareasList); Tareas.tsx decide cuál de las dos mostrar. Le pasa',
      ' * `key={editing?.id ?? \'new\'}` para que el formulario reinicie sus campos',
      ' * al cambiar entre "agregar" y "editar".',
      ' */',
      'export function TareasForm({ editing, onSubmit, onCancel }: TareasFormProps) {',
      "  const [nombre, setNombre] = useState(editing?.nombre ?? '');",
      '  const [duracion, setDuracion] = useState(String(editing?.duracion ?? 0));',
      '  const [presupuesto, setPresupuesto] = useState(String(editing?.presupuesto ?? 0));',
      '  const [hecho, setHecho] = useState(editing?.hecho ?? false);',
      '',
      '  function handleSubmit() {',
      "    if (nombre.trim() === '') return;",
      '    onSubmit({ nombre, hecho, duracion: Number(duracion), presupuesto: Number(presupuesto) });',
      '  }',
      '',
      '  return (',
      '    <View>',
      '      <View style={styles.formHeader}>',
      '        <TouchableOpacity style={styles.backBtn} onPress={onCancel} accessibilityLabel="Volver a la lista">',
      '          <Text style={styles.backBtnText}>←</Text>',
      '        </TouchableOpacity>',
      "        <Text style={styles.title}>{editing ? 'Editar tarea' : 'Nueva tarea'}</Text>",
      '      </View>',
      '      <TextInput style={styles.input} placeholder="Nombre" value={nombre} onChangeText={setNombre} />',
      '      <TextInput style={styles.input} placeholder="Duración (min)" value={duracion} onChangeText={setDuracion} keyboardType="numeric" />',
      '      <TextInput style={styles.input} placeholder="Presupuesto" value={presupuesto} onChangeText={setPresupuesto} keyboardType="numeric" />',
      '      <View style={styles.row}>',
      '        <Text>Hecho</Text>',
      '        <Switch value={hecho} onValueChange={setHecho} />',
      '      </View>',
      "      <Button label={editing ? 'Guardar cambios' : 'Agregar tarea'} onPress={handleSubmit} />",
      '    </View>',
      '  );',
      '}',
      '',
    ].join('\n');

    const tareasListTsx = [
      "import { View, Text, TouchableOpacity, FlatList } from 'react-native';",
      "import { Todo } from '../api';",
      "import { styles } from '../styles';",
      '',
      'interface TareasListProps {',
      '  todos: Todo[];',
      '  loading: boolean;',
      '  onEdit: (todo: Todo) => void;',
      '  onDelete: (id: string) => void;',
      '}',
      '',
      '/**',
      ' * Lista de tareas — separada del formulario (TareasForm). Las acciones de',
      ' * editar/eliminar son solo íconos (sin texto) para no saturar la fila.',
      ' */',
      'export function TareasList({ todos, loading, onEdit, onDelete }: TareasListProps) {',
      '  if (loading) return <Text>Cargando...</Text>;',
      '',
      '  return (',
      '    <FlatList',
      '      data={todos}',
      '      keyExtractor={(item) => item.id}',
      '      renderItem={({ item }) => (',
      '        <View style={styles.listItem}>',
      '          <Text style={styles.listItemText}>',
      "            {item.nombre} — {item.duracion} min · {item.presupuesto} · {item.hecho ? 'hecho' : 'pendiente'}",
      '          </Text>',
      '          <View style={{ flexDirection: \'row\' }}>',
      '            <TouchableOpacity',
      '              style={[styles.iconBtn, styles.iconBtnEdit]}',
      '              onPress={() => onEdit(item)}',
      '              accessibilityLabel="Editar tarea"',
      '            >',
      '              <Text style={styles.iconBtnText}>✎</Text>',
      '            </TouchableOpacity>',
      '            <TouchableOpacity',
      '              style={[styles.iconBtn, styles.iconBtnDelete]}',
      '              onPress={() => onDelete(item.id)}',
      '              accessibilityLabel="Eliminar tarea"',
      '            >',
      '              <Text style={styles.iconBtnText}>🗑</Text>',
      '            </TouchableOpacity>',
      '          </View>',
      '        </View>',
      '      )}',
      '    />',
      '  );',
      '}',
      '',
    ].join('\n');

    const tareasTsx = [
      "import { useEffect, useState } from 'react';",
      "import { View } from 'react-native';",
      "import { Todo, fetchTodos, createTodo, updateTodo, deleteTodo } from '../api';",
      "import { Card } from '../components/Card';",
      "import { FloatingActionButton } from '../components/FloatingActionButton';",
      "import { TareasForm } from './TareasForm';",
      "import { TareasList } from './TareasList';",
      "import { styles } from '../styles';",
      '',
      '/**',
      ' * Pantalla de Tareas: orquesta el formulario (TareasForm) y la lista',
      ' * (TareasList) como dos "vistas" separadas (`view`), en vez de mostrarlas',
      ' * juntas. La lista muestra un botón flotante ("+") para crear; tocar',
      ' * "editar" en un ítem también navega al formulario, ya precargado.',
      ' */',
      'export function TareasScreen() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      '  const [loading, setLoading] = useState(true);',
      '  const [editing, setEditing] = useState<Todo | null>(null);',
      "  const [view, setView] = useState<'list' | 'form'>('list');",
      '',
      '  function load() {',
      '    setLoading(true);',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }',
      '',
      '  useEffect(() => {',
      '    load();',
      '  }, []);',
      '',
      '  function openNewForm() {',
      '    setEditing(null);',
      "    setView('form');",
      '  }',
      '',
      '  function openEditForm(todo: Todo) {',
      '    setEditing(todo);',
      "    setView('form');",
      '  }',
      '',
      "  async function handleSubmit(data: Omit<Todo, 'id'>) {",
      '    if (editing) {',
      '      await updateTodo(editing.id, data);',
      '    } else {',
      '      await createTodo(data);',
      '    }',
      '    setEditing(null);',
      "    setView('list');",
      '    load();',
      '  }',
      '',
      '  async function handleDelete(id: string) {',
      '    await deleteTodo(id);',
      '    load();',
      '  }',
      '',
      "  if (view === 'form') {",
      '    return (',
      '      <View style={styles.card}>',
      '        <TareasForm',
      "          key={editing?.id ?? 'new'}",
      '          editing={editing}',
      '          onSubmit={handleSubmit}',
      "          onCancel={() => setView('list')}",
      '        />',
      '      </View>',
      '    );',
      '  }',
      '',
      '  return (',
      '    <View style={styles.listContainer}>',
      '      <Card title="Tareas">',
      '        <TareasList todos={todos} loading={loading} onEdit={openEditForm} onDelete={handleDelete} />',
      '      </Card>',
      '      <FloatingActionButton onPress={openNewForm} />',
      '    </View>',
      '  );',
      '}',
      '',
    ].join('\n');

    const promedioTsx = [
      "import { useEffect, useState } from 'react';",
      "import { Text } from 'react-native';",
      "import { Todo, fetchTodos } from '../api';",
      "import { Card } from '../components/Card';",
      '',
      '/** Ejercicio de lógica de ejemplo: promedio de duración. */',
      'export function PromedioScreen() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      '  const [loading, setLoading] = useState(true);',
      '',
      '  useEffect(() => {',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }, []);',
      '',
      '  const promedio = todos.length',
      '    ? todos.reduce((sum, t) => sum + t.duracion, 0) / todos.length',
      '    : 0;',
      '',
      '  return (',
      '    <Card title="Promedio de duración">',
      '      {loading ? (',
      '        <Text>Cargando...</Text>',
      '      ) : (',
      '        <Text>Promedio: {promedio.toFixed(1)} min ({todos.length} tareas)</Text>',
      '      )}',
      '    </Card>',
      '  );',
      '}',
      '',
    ].join('\n');

    const busquedaTsx = [
      "import { useEffect, useState } from 'react';",
      "import { Text, TextInput, FlatList } from 'react-native';",
      "import { Todo, fetchTodos } from '../api';",
      "import { Card } from '../components/Card';",
      "import { styles } from '../styles';",
      '',
      '/** Ejercicio de lógica de ejemplo: búsqueda por nombre. */',
      'export function BusquedaScreen() {',
      '  const [todos, setTodos] = useState<Todo[]>([]);',
      "  const [filtro, setFiltro] = useState('');",
      '  const [loading, setLoading] = useState(true);',
      '',
      '  useEffect(() => {',
      '    fetchTodos().then(setTodos).finally(() => setLoading(false));',
      '  }, []);',
      '',
      '  const resultados = todos.filter((t) => t.nombre.toLowerCase().includes(filtro.toLowerCase()));',
      '',
      '  return (',
      '    <Card title="Búsqueda de tareas">',
      '      <TextInput style={styles.input} placeholder="Buscar" value={filtro} onChangeText={setFiltro} />',
      '      {loading ? (',
      '        <Text>Cargando...</Text>',
      '      ) : (',
      '        <>',
      '          <Text>{resultados.length} resultado(s)</Text>',
      '          <FlatList',
      '            data={resultados}',
      '            keyExtractor={(item) => item.id}',
      '            renderItem={({ item }) => <Text style={styles.listItemText}>{item.nombre}</Text>}',
      '          />',
      '        </>',
      '      )}',
      '    </Card>',
      '  );',
      '}',
      '',
    ].join('\n');

    const appTsx = [
      "import { useState } from 'react';",
      "import { View, ScrollView, Text, TouchableOpacity } from 'react-native';",
      "import { TareasScreen } from './src/screens/Tareas';",
      "import { PromedioScreen } from './src/screens/Promedio';",
      "import { BusquedaScreen } from './src/screens/Busqueda';",
      "import { Card } from './src/components/Card';",
      "import { styles } from './src/styles';",
      '',
      "type Screen = 'home' | 'tareas' | 'promedio' | 'busqueda';",
      '',
      '/** "Menú" de la app: barra superior con botones que cambian de pantalla (equivalente,',
      ' *  en mobile, a un router de pantallas). */',
      'function Menu({ screen, onNavigate }: { screen: Screen; onNavigate: (s: Screen) => void }) {',
      '  const items: { key: Screen; label: string }[] = [',
      "    { key: 'home', label: 'Inicio' },",
      "    { key: 'tareas', label: 'Tareas' },",
      "    { key: 'promedio', label: 'Promedio' },",
      "    { key: 'busqueda', label: 'Buscar' },",
      '  ];',
      '  return (',
      '    <View style={styles.menu}>',
      '      {items.map((item) => (',
      '        <TouchableOpacity',
      '          key={item.key}',
      '          onPress={() => onNavigate(item.key)}',
      '          style={[styles.menuBtn, screen === item.key && styles.menuBtnActive]}',
      '        >',
      '          <Text style={[styles.menuBtnText, screen === item.key && styles.menuBtnTextActive]}>',
      '            {item.label}',
      '          </Text>',
      '        </TouchableOpacity>',
      '      ))}',
      '    </View>',
      '  );',
      '}',
      '',
      'function HomeScreen() {',
      '  return (',
      "    <Card title='Base React Native — Tareas'>",
      '      <Text>',
      '        Usá el menú de arriba para navegar. CRUD completo contra una API real',
      "        ({'/todo-api/todos'}), punto de partida para armar el mismo patrón contra otra API.",
      '      </Text>',
      '    </Card>',
      '  );',
      '}',
      '',
      'export default function App() {',
      "  const [screen, setScreen] = useState<Screen>('home');",
      '',
      '  let content;',
      '  switch (screen) {',
      "    case 'tareas':",
      '      content = <TareasScreen />;',
      '      break;',
      "    case 'promedio':",
      '      content = <PromedioScreen />;',
      '      break;',
      "    case 'busqueda':",
      '      content = <BusquedaScreen />;',
      '      break;',
      '    default:',
      '      content = <HomeScreen />;',
      '  }',
      '',
      '  return (',
      '    <View style={styles.app}>',
      '      <Menu screen={screen} onNavigate={setScreen} />',
      '      <ScrollView style={styles.content}>{content}</ScrollView>',
      '    </View>',
      '  );',
      '}',
      '',
    ].join('\n');

    return [
      { name: 'App.tsx', path: '/App.tsx', is_folder: false, content: appTsx },
      { name: 'src', path: '/src', is_folder: true, content: '' },
      { name: 'api.ts', path: '/src/api.ts', is_folder: false, content: apiTs },
      { name: 'styles.ts', path: '/src/styles.ts', is_folder: false, content: stylesTs },
      { name: 'models', path: '/src/models', is_folder: true, content: '' },
      { name: 'Todo.ts', path: '/src/models/Todo.ts', is_folder: false, content: todoModelTs },
      { name: 'components', path: '/src/components', is_folder: true, content: '' },
      { name: 'Button.tsx', path: '/src/components/Button.tsx', is_folder: false, content: buttonTsx },
      { name: 'Card.tsx', path: '/src/components/Card.tsx', is_folder: false, content: cardTsx },
      {
        name: 'FloatingActionButton.tsx',
        path: '/src/components/FloatingActionButton.tsx',
        is_folder: false,
        content: floatingActionButtonTsx,
      },
      { name: 'screens', path: '/src/screens', is_folder: true, content: '' },
      { name: 'Tareas.tsx', path: '/src/screens/Tareas.tsx', is_folder: false, content: tareasTsx },
      { name: 'TareasForm.tsx', path: '/src/screens/TareasForm.tsx', is_folder: false, content: tareasFormTsx },
      { name: 'TareasList.tsx', path: '/src/screens/TareasList.tsx', is_folder: false, content: tareasListTsx },
      { name: 'Promedio.tsx', path: '/src/screens/Promedio.tsx', is_folder: false, content: promedioTsx },
      { name: 'Busqueda.tsx', path: '/src/screens/Busqueda.tsx', is_folder: false, content: busquedaTsx },
    ];
  }

  // ── 7. Plantillas de Playground (Hello World básico por lenguaje) ────────────
  private async seedPlaygroundTemplates(admin: User) {
    const templates: {
      name: string;
      language: string;
      description: string;
      files: PlaygroundTemplate['files'];
    }[] = [
      {
        name: 'Hello World — Python', language: 'python',
        description: 'Ejemplo básico de Python: imprime un saludo por consola.',
        files: [{ name: 'main.py', path: '/main.py', is_folder: false, content: 'print("Hello World!")\n' }],
      },
      {
        name: 'Hello World — JavaScript', language: 'javascript',
        description: 'Ejemplo básico de JavaScript: imprime un saludo por consola.',
        files: [{ name: 'main.js', path: '/main.js', is_folder: false, content: 'console.log("Hello World!");\n' }],
      },
      {
        name: 'Hello World — TypeScript', language: 'typescript',
        description: 'Ejemplo básico de TypeScript: imprime un saludo por consola.',
        files: [{ name: 'main.ts', path: '/main.ts', is_folder: false, content: 'const message: string = "Hello World!";\nconsole.log(message);\n' }],
      },
      {
        name: 'Hello World — Kotlin', language: 'kotlin',
        description: 'Ejemplo básico de Kotlin: imprime un saludo por consola.',
        files: [{ name: 'main.kt', path: '/main.kt', is_folder: false, content: 'fun main() {\n    println("Hello World!")\n}\n' }],
      },
      {
        name: 'Hello World — Dart', language: 'dart',
        description: 'Ejemplo básico de Dart: imprime un saludo por consola.',
        files: [{ name: 'main.dart', path: '/main.dart', is_folder: false, content: 'void main() {\n  print("Hello World!");\n}\n' }],
      },
      {
        name: 'Hello World — R', language: 'r',
        description: 'Ejemplo básico de R: imprime un saludo por consola.',
        files: [{ name: 'main.R', path: '/main.R', is_folder: false, content: 'cat("Hello World!\\n")\n' }],
      },
      {
        name: 'Hello World — HTML/CSS/JS', language: 'html',
        description: 'Ejemplo básico web: una página con un saludo.',
        files: [
          { name: 'index.html', path: '/index.html', is_folder: false, content: '<!DOCTYPE html>\n<html>\n<head>\n  <link rel="stylesheet" href="style.css">\n</head>\n<body>\n  <h1>Hello World!</h1>\n  <script src="script.js"></script>\n</body>\n</html>\n' },
          { name: 'style.css', path: '/style.css', is_folder: false, content: 'h1 { color: #333; text-align: center; font-family: sans-serif; }\n' },
          { name: 'script.js', path: '/script.js', is_folder: false, content: 'console.log("Hello World!");\n' },
        ],
      },
      {
        name: 'HTML/CSS/JS — Base CRUD de Tareas (arreglo, sin API)', language: 'html-array',
        description:
          'Base de HTML/CSS/JS puro con un CRUD completo (listar/crear/editar/eliminar) sobre un ' +
          'arreglo de JavaScript en memoria (`tareas`), SIN conexión a ninguna API/backend. ' +
          'Incluye además un cálculo de promedio y una búsqueda/filtro, todo ya resuelto como ' +
          'punto de partida para practicar manipulación del DOM.',
        files: [
          {
            name: 'index.html', path: '/index.html', is_folder: false,
            content: [
              '<!DOCTYPE html>',
              '<html lang="es">',
              '<head>',
              '  <meta charset="UTF-8" />',
              '  <title>Base CRUD de Tareas (arreglo, sin API)</title>',
              '  <link rel="stylesheet" href="styles.css" />',
              '</head>',
              '<body>',
              '  <nav>',
              '    <button onclick="mostrarSeccion(\'inicio\')">Inicio</button>',
              '    <button onclick="mostrarSeccion(\'tareas\')">Tareas (CRUD)</button>',
              '    <button onclick="mostrarSeccion(\'promedio\')">Promedio de progreso</button>',
              '    <button onclick="mostrarSeccion(\'busqueda\')">Búsqueda</button>',
              '  </nav>',
              '',
              '  <section id="seccion-inicio">',
              '    <h1>Base CRUD de Tareas (arreglo en memoria, sin API)</h1>',
              '    <p>Este proyecto gestiona un arreglo <code>tareas</code> declarado en <code>src/data.js</code>. No hay <code>fetch</code> ni backend: todas las operaciones (crear, editar, eliminar, listar) se hacen directamente sobre ese arreglo en memoria, en <code>src/api.js</code>.</p>',
              '  </section>',
              '',
              '  <section id="seccion-tareas" style="display: none">',
              '    <h2>Tareas</h2>',
              '    <form id="form-tarea" onsubmit="return false;">',
              '      <input id="tarea-tarea" type="text" placeholder="Tarea" />',
              '      <input id="tarea-materia" type="text" placeholder="Materia" />',
              '      <input id="tarea-prioridad" type="text" placeholder="Prioridad" />',
              '      <input id="tarea-progreso" type="number" placeholder="Progreso (%)" />',
              '      <input id="tarea-fechaLimite" type="text" placeholder="Fecha límite (YYYY-MM-DD)" />',
              '      <input id="tarea-responsable" type="text" placeholder="Responsable" />',
              '      <label><input id="tarea-completada" type="checkbox" /> Completada</label>',
              '      <button onclick="guardarTarea()">Guardar</button>',
              '      <button onclick="cancelarEdicionTarea()">Cancelar edición</button>',
              '    </form>',
              '    <table id="tabla-tareas">',
              '      <thead>',
              '        <tr><th>Tarea</th><th>Materia</th><th>Prioridad</th><th>Progreso</th><th>Fecha límite</th><th>Responsable</th><th>Completada</th><th>Acciones</th></tr>',
              '      </thead>',
              '      <tbody></tbody>',
              '    </table>',
              '  </section>',
              '',
              '  <section id="seccion-promedio" style="display: none">',
              '    <h2>Promedio de progreso</h2>',
              '    <button onclick="calcularPromedio()">Calcular</button>',
              '    <div id="promedioResultado"></div>',
              '  </section>',
              '',
              '  <section id="seccion-busqueda" style="display: none">',
              '    <h2>Búsqueda por materia o responsable</h2>',
              '    <input id="busqueda-texto" type="text" placeholder="Escribe materia o responsable..." oninput="filtrarTareas()" />',
              '    <table id="tabla-busqueda">',
              '      <thead>',
              '        <tr><th>Tarea</th><th>Materia</th><th>Responsable</th><th>Progreso</th></tr>',
              '      </thead>',
              '      <tbody></tbody>',
              '    </table>',
              '  </section>',
              '',
              '  <script src="nav.js"></script>',
              '  <script src="src/data.js"></script>',
              '  <script src="src/api.js"></script>',
              '  <script src="src/tareas.js"></script>',
              '  <script src="src/promedio.js"></script>',
              '  <script src="src/busqueda.js"></script>',
              '</body>',
              '</html>',
              '',
            ].join('\n'),
          },
          {
            name: 'styles.css', path: '/styles.css', is_folder: false,
            content: [
              'body { font-family: sans-serif; margin: 0; padding: 0; color: #222; }',
              'nav { background: #1f2937; padding: 0.75rem 1rem; display: flex; gap: 0.5rem; flex-wrap: wrap; }',
              'nav button { background: #374151; color: white; border: none; padding: 0.5rem 1rem; border-radius: 4px; cursor: pointer; }',
              'nav button:hover { background: #4b5563; }',
              'section { padding: 1.5rem; }',
              'table { border-collapse: collapse; width: 100%; margin-top: 1rem; }',
              'th, td { border: 1px solid #d1d5db; padding: 0.5rem 0.75rem; text-align: left; }',
              'th { background: #f3f4f6; }',
              'form { display: flex; gap: 0.5rem; flex-wrap: wrap; margin-bottom: 1rem; align-items: center; }',
              'input[type="text"], input[type="number"] { padding: 0.4rem; border: 1px solid #d1d5db; border-radius: 4px; }',
              'button { cursor: pointer; }',
              '',
            ].join('\n'),
          },
          {
            name: 'nav.js', path: '/nav.js', is_folder: false,
            content: [
              'function mostrarSeccion(id) {',
              "  const secciones = ['inicio', 'tareas', 'promedio', 'busqueda'];",
              '  secciones.forEach((s) => {',
              "    document.getElementById('seccion-' + s).style.display = s === id ? 'block' : 'none';",
              '  });',
              '}',
              '',
            ].join('\n'),
          },
          {
            name: 'src', path: '/src', is_folder: true, content: '',
          },
          {
            name: 'data.js', path: '/src/data.js', is_folder: false,
            content: [
              '// Arreglo en memoria — NO hay fetch ni API, todo vive acá.',
              'let tareas = [',
              "  { id: 1, tarea: 'Terminar informe de proyecto', materia: 'Programación IV', prioridad: 'Alta', progreso: 40, fechaLimite: '2026-08-01', responsable: 'Juan Pérez', completada: false },",
              "  { id: 2, tarea: 'Estudiar para el examen', materia: 'Bases de Datos', prioridad: 'Alta', progreso: 20, fechaLimite: '2026-07-28', responsable: 'María Gómez', completada: false },",
              "  { id: 3, tarea: 'Comprar materiales', materia: 'Diseño Gráfico', prioridad: 'Media', progreso: 100, fechaLimite: '2026-07-20', responsable: 'Carlos Ruiz', completada: true },",
              "  { id: 4, tarea: 'Reunión con el equipo', materia: 'Programación IV', prioridad: 'Media', progreso: 0, fechaLimite: '2026-08-05', responsable: 'Ana Torres', completada: false },",
              "  { id: 5, tarea: 'Revisar correos pendientes', materia: 'Administración', prioridad: 'Baja', progreso: 100, fechaLimite: '2026-07-15', responsable: 'Luis Salas', completada: true },",
              '];',
              'let nextId = 6;',
              '',
            ].join('\n'),
          },
          {
            name: 'api.js', path: '/src/api.js', is_folder: false,
            content: [
              '// "API" en memoria: funciones síncronas que operan sobre el arreglo `tareas` de data.js.',
              '// No hay fetch ni backend — esto simula las operaciones de un CRUD real.',
              '',
              'function listarTareas() {',
              '  return tareas;',
              '}',
              '',
              'function crearTarea(datos) {',
              '  const nueva = { id: nextId++, ...datos };',
              '  tareas.push(nueva);',
              '  return nueva;',
              '}',
              '',
              'function actualizarTarea(id, datos) {',
              '  const index = tareas.findIndex((t) => t.id === id);',
              '  if (index === -1) return null;',
              '  tareas[index] = { ...tareas[index], ...datos };',
              '  return tareas[index];',
              '}',
              '',
              'function eliminarTarea(id) {',
              '  tareas = tareas.filter((t) => t.id !== id);',
              '}',
              '',
            ].join('\n'),
          },
          {
            name: 'tareas.js', path: '/src/tareas.js', is_folder: false,
            content: [
              '// CRUD completo, ya resuelto, contra el arreglo `tareas` (sin fetch, sin API).',
              'let idEditando = null;',
              '',
              'function cargarTareas() {',
              '  renderTablaTareas(listarTareas());',
              '}',
              '',
              'function renderTablaTareas(items) {',
              "  const tbody = document.querySelector('#tabla-tareas tbody');",
              "  tbody.innerHTML = '';",
              '  items.forEach((t) => {',
              "    const tr = document.createElement('tr');",
              '    tr.innerHTML = `',
              '      <td>${t.tarea}</td>',
              '      <td>${t.materia}</td>',
              '      <td>${t.prioridad}</td>',
              '      <td>${t.progreso}%</td>',
              '      <td>${t.fechaLimite}</td>',
              '      <td>${t.responsable}</td>',
              "      <td>${t.completada ? 'Sí' : 'No'}</td>",
              '      <td>',
              '        <button onclick="cargarEdicionTarea(${t.id})">Editar</button>',
              '        <button onclick="eliminarTareaUI(${t.id})">Eliminar</button>',
              '      </td>',
              '    `;',
              '    tbody.appendChild(tr);',
              '  });',
              '}',
              '',
              'function leerFormularioTarea() {',
              '  return {',
              "    tarea: document.getElementById('tarea-tarea').value,",
              "    materia: document.getElementById('tarea-materia').value,",
              "    prioridad: document.getElementById('tarea-prioridad').value,",
              "    progreso: Number(document.getElementById('tarea-progreso').value) || 0,",
              "    fechaLimite: document.getElementById('tarea-fechaLimite').value,",
              "    responsable: document.getElementById('tarea-responsable').value,",
              "    completada: document.getElementById('tarea-completada').checked,",
              '  };',
              '}',
              '',
              'function limpiarFormularioTarea() {',
              "  document.getElementById('tarea-tarea').value = '';",
              "  document.getElementById('tarea-materia').value = '';",
              "  document.getElementById('tarea-prioridad').value = '';",
              "  document.getElementById('tarea-progreso').value = '';",
              "  document.getElementById('tarea-fechaLimite').value = '';",
              "  document.getElementById('tarea-responsable').value = '';",
              "  document.getElementById('tarea-completada').checked = false;",
              '  idEditando = null;',
              '}',
              '',
              'function guardarTarea() {',
              '  const datos = leerFormularioTarea();',
              '  if (idEditando === null) {',
              '    crearTarea(datos);',
              '  } else {',
              '    actualizarTarea(idEditando, datos);',
              '  }',
              '  limpiarFormularioTarea();',
              '  cargarTareas();',
              '}',
              '',
              'function cargarEdicionTarea(id) {',
              '  const t = listarTareas().find((x) => x.id === id);',
              '  if (!t) return;',
              "  document.getElementById('tarea-tarea').value = t.tarea;",
              "  document.getElementById('tarea-materia').value = t.materia;",
              "  document.getElementById('tarea-prioridad').value = t.prioridad;",
              "  document.getElementById('tarea-progreso').value = t.progreso;",
              "  document.getElementById('tarea-fechaLimite').value = t.fechaLimite;",
              "  document.getElementById('tarea-responsable').value = t.responsable;",
              "  document.getElementById('tarea-completada').checked = t.completada;",
              '  idEditando = id;',
              '}',
              '',
              'function cancelarEdicionTarea() {',
              '  limpiarFormularioTarea();',
              '}',
              '',
              'function eliminarTareaUI(id) {',
              '  eliminarTarea(id);',
              '  cargarTareas();',
              '}',
              '',
              "window.addEventListener('DOMContentLoaded', cargarTareas);",
              '',
            ].join('\n'),
          },
          {
            name: 'promedio.js', path: '/src/promedio.js', is_folder: false,
            content: [
              '// Ya resuelto: promedio de progreso de todas las tareas.',
              'function calcularPromedio() {',
              '  const items = listarTareas();',
              "  const div = document.getElementById('promedioResultado');",
              '  if (items.length === 0) {',
              "    div.textContent = 'No hay tareas.';",
              '    return;',
              '  }',
              '  const promedio = items.reduce((acc, t) => acc + t.progreso, 0) / items.length;',
              '  div.textContent = `Promedio de progreso: ${promedio.toFixed(1)}%`;',
              '}',
              '',
            ].join('\n'),
          },
          {
            name: 'busqueda.js', path: '/src/busqueda.js', is_folder: false,
            content: [
              '// Ya resuelto: filtra tareas por materia o responsable (coincidencia parcial, sin distinguir mayúsculas).',
              'function filtrarTareas() {',
              "  const texto = document.getElementById('busqueda-texto').value.trim().toLowerCase();",
              '  const items = listarTareas().filter(',
              '    (t) =>',
              '      t.materia.toLowerCase().includes(texto) ||',
              '      t.responsable.toLowerCase().includes(texto),',
              '  );',
              "  const tbody = document.querySelector('#tabla-busqueda tbody');",
              "  tbody.innerHTML = '';",
              '  items.forEach((t) => {',
              "    const tr = document.createElement('tr');",
              '    tr.innerHTML = `<td>${t.tarea}</td><td>${t.materia}</td><td>${t.responsable}</td><td>${t.progreso}%</td>`;',
              '    tbody.appendChild(tr);',
              '  });',
              '}',
              '',
              "window.addEventListener('DOMContentLoaded', filtrarTareas);",
              '',
            ].join('\n'),
          },
        ],
      },
      {
        name: 'Hello World — React', language: 'react',
        description: 'Ejemplo básico de React + TypeScript: componente que muestra un saludo.',
        files: [
          { name: 'src', path: '/src', is_folder: true, content: '' },
          {
            name: 'main.tsx', path: '/src/main.tsx', is_folder: false,
            content: `import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App';\n\nconst root = ReactDOM.createRoot(document.getElementById('root')!);\nroot.render(<App />);\n`,
          },
          {
            name: 'App.tsx', path: '/src/App.tsx', is_folder: false,
            content: `import React from 'react';\n\nexport default function App() {\n  return (\n    <div style={{ fontFamily: 'sans-serif', padding: '2rem', textAlign: 'center' }}>\n      <h1>Hello World!</h1>\n    </div>\n  );\n}\n`,
          },
        ],
      },
      {
        name: 'Hello World — Flutter', language: 'flutter',
        description: 'Ejemplo básico de Flutter: una pantalla con un saludo.',
        files: [
          { name: 'lib', path: '/lib', is_folder: true, content: '' },
          {
            name: 'main.dart', path: '/lib/main.dart', is_folder: false,
            content: `import 'package:flutter/material.dart';\n\nvoid main() {\n  runApp(const MyApp());\n}\n\nclass MyApp extends StatelessWidget {\n  const MyApp({super.key});\n\n  @override\n  Widget build(BuildContext context) {\n    return MaterialApp(\n      debugShowCheckedModeBanner: false,\n      home: Scaffold(\n        body: Center(\n          child: Text('Hello World!', style: TextStyle(fontSize: 24)),\n        ),\n      ),\n    );\n  }\n}\n`,
          },
          {
            name: 'pubspec.yaml', path: '/pubspec.yaml', is_folder: false,
            content: `name: flutter_hello_world\ndescription: Ejemplo básico de Flutter.\n\nenvironment:\n  sdk: '>=3.0.0 <4.0.0'\n  flutter: '>=3.10.0'\n\ndependencies:\n  flutter:\n    sdk: flutter\n`,
          },
        ],
      },
      {
        name: 'Hello World — React Native', language: 'react-native',
        description: 'Ejemplo básico de React Native: una pantalla con un saludo.',
        files: [
          {
            name: 'App.tsx', path: '/App.tsx', is_folder: false,
            content: `import { Text, View } from 'react-native';\n\nexport default function App() {\n  return (\n    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>\n      <Text>Hello World!</Text>\n    </View>\n  );\n}\n`,
          },
        ],
      },
      {
        name: 'Hello World — Vue', language: 'vue',
        description: 'Ejemplo básico de Vue: un componente que muestra un saludo.',
        files: [
          {
            name: 'App.js', path: '/App.js', is_folder: false,
            content: `const { createApp } = Vue;\n\ncreateApp({\n  template: \`<h1 style="text-align: center; font-family: sans-serif; margin-top: 2rem;">Hello World!</h1>\`\n}).mount("#app");\n`,
          },
        ],
      },
      {
        name: 'Hello World — Angular', language: 'angular',
        description: 'Ejemplo básico de Angular: muestra un saludo en pantalla.',
        files: [
          {
            name: 'app.ts', path: '/app.ts', is_folder: false,
            content: `document.body.innerHTML = \`<h1 style="text-align: center; font-family: sans-serif; margin-top: 2rem;">Hello World!</h1>\`;\n`,
          },
        ],
      },
      {
        name: 'React + Vitest — Servicio y Controlador', language: 'react',
        description: 'Proyecto de práctica con un servicio y un componente controlador, cada uno con su test (Vitest + Testing Library). Usa el botón "Ejecutar tests".',
        files: [
          { name: 'src', path: '/src', is_folder: true, content: '' },
          { name: 'services', path: '/src/services', is_folder: true, content: '' },
          { name: 'controllers', path: '/src/controllers', is_folder: true, content: '' },
          {
            name: 'main.tsx', path: '/src/main.tsx', is_folder: false,
            content: `import React from 'react';\nimport ReactDOM from 'react-dom/client';\nimport App from './App';\n\nconst root = ReactDOM.createRoot(document.getElementById('root')!);\nroot.render(<App />);\n`,
          },
          {
            name: 'App.tsx', path: '/src/App.tsx', is_folder: false,
            content: `import React from 'react';\nimport UserController from './controllers/UserController';\n\nexport default function App() {\n  return (\n    <div style={{ fontFamily: 'sans-serif', padding: '2rem', maxWidth: 600, margin: '0 auto' }}>\n      <h1>Servicio y Controlador</h1>\n      <UserController />\n    </div>\n  );\n}\n`,
          },
          {
            name: 'userService.ts', path: '/src/services/userService.ts', is_folder: false,
            content: `export interface Usuario {\n  id: number;\n  nombre: string;\n}\n\nconst USUARIOS: Usuario[] = [\n  { id: 1, nombre: 'Ada Lovelace' },\n  { id: 2, nombre: 'Alan Turing' },\n];\n\n/** Devuelve el listado de usuarios. */\nexport function obtenerUsuarios(): Usuario[] {\n  return USUARIOS;\n}\n\n/** Busca un usuario por id, o undefined si no existe. */\nexport function buscarUsuarioPorId(id: number): Usuario | undefined {\n  return USUARIOS.find((u) => u.id === id);\n}\n`,
          },
          {
            name: 'userService.test.ts', path: '/src/services/userService.test.ts', is_folder: false,
            content: `import { describe, it, expect } from 'vitest';\nimport { obtenerUsuarios, buscarUsuarioPorId } from './userService';\n\ndescribe('userService', () => {\n  it('obtenerUsuarios devuelve el listado completo', () => {\n    expect(obtenerUsuarios()).toHaveLength(2);\n  });\n\n  it('buscarUsuarioPorId encuentra un usuario existente', () => {\n    const usuario = buscarUsuarioPorId(1);\n    expect(usuario?.nombre).toBe('Ada Lovelace');\n  });\n\n  it('buscarUsuarioPorId devuelve undefined si no existe', () => {\n    expect(buscarUsuarioPorId(999)).toBeUndefined();\n  });\n});\n`,
          },
          {
            name: 'UserController.tsx', path: '/src/controllers/UserController.tsx', is_folder: false,
            content: `import React, { useState } from 'react';\nimport { obtenerUsuarios } from '../services/userService';\n\nexport default function UserController() {\n  const [usuarios] = useState(obtenerUsuarios());\n\n  return (\n    <div>\n      <h2>Usuarios</h2>\n      <ul>\n        {usuarios.map((u) => (\n          <li key={u.id}>{u.nombre}</li>\n        ))}\n      </ul>\n    </div>\n  );\n}\n`,
          },
          {
            name: 'UserController.test.tsx', path: '/src/controllers/UserController.test.tsx', is_folder: false,
            content: `import { render, screen } from '@testing-library/react';\nimport { describe, it, expect } from 'vitest';\nimport UserController from './UserController';\n\ndescribe('UserController', () => {\n  it('renderiza la lista de usuarios del servicio', () => {\n    render(<UserController />);\n    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();\n    expect(screen.getByText('Alan Turing')).toBeInTheDocument();\n  });\n});\n`,
          },
        ],
      },
      {
        name: 'NestJS + Jest — Servicio, Controlador y Endpoint', language: 'nestjs',
        description: 'Proyecto de práctica con un servicio (lógica simple) y un controlador con un endpoint GET, cada uno con su test (Jest + ts-jest, endpoint probado con supertest). Usa el botón "Ejecutar" para ver el bootstrap y "Ejecutar tests" para correr Jest.',
        files: [
          { name: 'src', path: '/src', is_folder: true, content: '' },
          {
            name: 'main.ts', path: '/src/main.ts', is_folder: false,
            content: `import 'reflect-metadata';\nimport { NestFactory } from '@nestjs/core';\nimport { AppModule } from './app.module';\n\nasync function bootstrap() {\n  const app = await NestFactory.create(AppModule);\n  await app.listen(3000);\n  console.log('🐱 Nest application is running (bootstrap OK)');\n}\nbootstrap();\n`,
          },
          {
            name: 'app.module.ts', path: '/src/app.module.ts', is_folder: false,
            content: `import { Module } from '@nestjs/common';\nimport { AppController } from './app.controller';\nimport { AppService } from './app.service';\n\n@Module({\n  controllers: [AppController],\n  providers: [AppService],\n})\nexport class AppModule {}\n`,
          },
          {
            name: 'app.service.ts', path: '/src/app.service.ts', is_folder: false,
            content: `import { Injectable } from '@nestjs/common';\n\nexport interface Tarea {\n  id: number;\n  titulo: string;\n  completada: boolean;\n}\n\n@Injectable()\nexport class AppService {\n  private tareas: Tarea[] = [\n    { id: 1, titulo: 'Aprender NestJS', completada: false },\n    { id: 2, titulo: 'Escribir tests con Jest', completada: false },\n  ];\n\n  /** Devuelve todas las tareas. */\n  obtenerTareas(): Tarea[] {\n    return this.tareas;\n  }\n\n  /** Marca una tarea como completada. Devuelve la tarea actualizada o undefined si no existe. */\n  completarTarea(id: number): Tarea | undefined {\n    const tarea = this.tareas.find((t) => t.id === id);\n    if (tarea) tarea.completada = true;\n    return tarea;\n  }\n}\n`,
          },
          // Unit test — run it with the "Ejecutar tests" button (Jest)
          {
            name: 'app.service.spec.ts', path: '/src/app.service.spec.ts', is_folder: false,
            content: `import { Test, TestingModule } from '@nestjs/testing';\nimport { AppService } from './app.service';\n\ndescribe('AppService', () => {\n  let service: AppService;\n\n  beforeEach(async () => {\n    const module: TestingModule = await Test.createTestingModule({\n      providers: [AppService],\n    }).compile();\n\n    service = module.get<AppService>(AppService);\n  });\n\n  it('obtenerTareas devuelve el listado inicial', () => {\n    expect(service.obtenerTareas()).toHaveLength(2);\n  });\n\n  it('completarTarea marca una tarea existente como completada', () => {\n    const tarea = service.completarTarea(1);\n    expect(tarea?.completada).toBe(true);\n  });\n\n  it('completarTarea devuelve undefined si la tarea no existe', () => {\n    expect(service.completarTarea(999)).toBeUndefined();\n  });\n});\n`,
          },
          {
            name: 'app.controller.ts', path: '/src/app.controller.ts', is_folder: false,
            content: `import { Controller, Get, Param } from '@nestjs/common';\nimport { AppService } from './app.service';\n\n@Controller('tareas')\nexport class AppController {\n  constructor(private readonly appService: AppService) {}\n\n  @Get()\n  listar() {\n    return this.appService.obtenerTareas();\n  }\n\n  @Get(':id/completar')\n  completar(@Param('id') id: string) {\n    return this.appService.completarTarea(Number(id));\n  }\n}\n`,
          },
          // Endpoint test with supertest — no real port needed, uses
          // app.getHttpServer() directly (in-memory HTTP)
          {
            name: 'app.controller.spec.ts', path: '/src/app.controller.spec.ts', is_folder: false,
            content: `import { Test, TestingModule } from '@nestjs/testing';\nimport { INestApplication } from '@nestjs/common';\nimport request from 'supertest';\nimport { AppModule } from './app.module';\n\ndescribe('AppController (e2e)', () => {\n  let app: INestApplication;\n\n  beforeAll(async () => {\n    const moduleFixture: TestingModule = await Test.createTestingModule({\n      imports: [AppModule],\n    }).compile();\n\n    app = moduleFixture.createNestApplication();\n    await app.init();\n  });\n\n  afterAll(async () => {\n    await app.close();\n  });\n\n  it('GET /tareas devuelve el listado de tareas', () => {\n    return request(app.getHttpServer())\n      .get('/tareas')\n      .expect(200)\n      .expect((res) => {\n        expect(res.body).toHaveLength(2);\n      });\n  });\n\n  it('GET /tareas/:id/completar marca una tarea como completada', () => {\n    return request(app.getHttpServer())\n      .get('/tareas/1/completar')\n      .expect(200)\n      .expect((res) => {\n        expect(res.body.completada).toBe(true);\n      });\n  });\n});\n`,
          },
        ],
      },
      {
        name: 'React — Base CRUD de Tareas (Router + API)', language: 'react',
        description: 'Proyecto base full-funcional: router (hash) + menú, CRUD completo de tareas contra la API real /todo-api/todos, y 2 pantallas separadas de ejercicios de lógica (promedio, búsqueda). Punto de partida para armar el mismo patrón contra otras APIs.',
        files: this.buildReactBaseCrudFiles(),
      },
      {
        name: 'React Native — Base CRUD de Tareas', language: 'react-native',
        description: 'Proyecto base full-funcional (Expo Snack): CRUD completo de tareas contra la API real /todo-api/todos, con menú de navegación por pantallas y 2 ejercicios de lógica (promedio, búsqueda). Punto de partida para armar el mismo patrón contra otras APIs.',
        files: this.buildReactNativeBaseCrudFiles(),
      },
    ];

    for (const t of templates) {
      const exists = await this.playgroundTemplatesRepo.findOne({ where: { name: t.name } });
      if (!exists) {
        await this.playgroundTemplatesRepo.save(
          this.playgroundTemplatesRepo.create({
            name: t.name,
            description: t.description,
            language: t.language,
            files: t.files,
            created_by: admin.id,
          }),
        );
      }
    }
  }

  // ── Examen con variantes temáticas (TypeScript) ────────────
  private async seedExamTemplates(admin: User) {
    const templateName = 'Estructuras de Control, Ciclos y Switch';
    const exists = await this.examTemplatesRepo.findOne({ where: { name: templateName } });
    if (exists) return;

    // Same difficulty/structure/numbers as the base guide, only re-themed vocabulary:
    //   Q1: for + if/else if — tarifa por horas (0h gratis, 1-2h $1.50/h, 3-5h $1.00/h, >5h $8.00 fijo)
    //   Q2: switch — 4 planes/tipos con descuento (0%, 5%, 10%, 15%)
    //   Q3: for + if/else if — clasifica 6 elementos por precio en 4 segmentos
    //   Q4: while (centinela 0) — tarifa por categoría (1-4), cuenta reservas de "alto valor" (> $300)
    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Restaurante', order_index: 0,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de ocupación de mesas',
            statement: 'Se registra el tiempo (en horas) que permanecieron ocupadas 5 mesas del restaurante en una noche. La tarifa de servicio por mesa es: 0 horas: gratis; 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el cargo de servicio de cada mesa y, al final, indica cuántas mesas pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Menús con descuento',
            statement: 'El restaurante ofrece 4 tipos de menú (plan 1 a 4: Ejecutivo, Familiar, Buffet, Degustación). Escribe una función que reciba el número de plan y la cantidad de comensales, calcule el precio base × comensales como subtotal, aplique un descuento según el plan usando switch (Plan 1: 0%, Plan 2: 5%, Plan 3: 10%, Plan 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de platos por precio',
            statement: 'El restaurante tiene 6 platos en su menú con distintos precios. Usando un ciclo for y una estructura if/else if, clasifica cada plato por precio en 4 categorías (Económico: menos de $10; Estándar: $10 a $20; Premium: $20 a $35; Gourmet: más de $35), acumula el valor total del menú y cuenta cuántos platos son de categoría Gourmet.',
          },
          {
            order: 4, points: 2.5, title: 'Facturación de reservas de mesa',
            statement: 'Se registran reservas de mesa una por una: para cada reserva se ingresa la categoría de mesa (1: mesa estándar $80; 2: mesa VIP $150; 3: salón privado pequeño $280; 4: salón privado grande $450), hasta que se ingresa 0 (centinela) que indica el fin del turno. Usando un ciclo while, acumula la recaudación total del turno y cuenta cuántas reservas fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Cine', order_index: 1,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de anticipación de boletos',
            statement: 'Se registra, para 5 boletos vendidos, cuántas horas antes de la función fueron comprados. La tarifa es: comprado el mismo día (0 horas antes): gratis (promoción); 1 a 2 horas antes: $1.50 por hora de anticipación; 3 a 5 horas antes: $1.00 por hora de anticipación; más de 5 horas antes: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el cargo de cada boleto y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Salas con descuento',
            statement: 'El cine ofrece 4 tipos de sala (tipo 1 a 4: Estándar, VIP, 3D, IMAX). Escribe una función que reciba el tipo de sala y la cantidad de boletos, calcule el precio base × boletos como subtotal, aplique un descuento según el tipo de sala usando switch (Tipo 1: 0%, Tipo 2: 5%, Tipo 3: 10%, Tipo 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de películas por recaudación',
            statement: 'La cartelera tiene 6 películas con distinta recaudación en su primer fin de semana. Usando un ciclo for y una estructura if/else if, clasifica cada película por recaudación en 4 segmentos (Bajo: menos de $1,000,000; Medio: $1,000,000 a $10,000,000; Alto: $10,000,000 a $50,000,000; Blockbuster: más de $50,000,000), acumula la recaudación total y cuenta cuántas películas son Blockbuster.',
          },
          {
            order: 4, points: 2.5, title: 'Venta de entradas hasta agotar función',
            statement: 'Se venden entradas una por una: para cada venta se ingresa la categoría de sala (1: Estándar $60; 2: VIP $120; 3: 3D $200; 4: IMAX/Premium $350), hasta que se ingresa 0 (centinela) que indica que la función se agotó o cerró la venta. Usando un ciclo while, acumula la recaudación total de la función y cuenta cuántas ventas fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Veterinaria', order_index: 2,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de internación',
            statement: 'Se registra el tiempo (en horas) que 5 mascotas estuvieron internadas en observación. La tarifa es: 0 horas: gratis (solo revisión); 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el costo de internación de cada mascota y cuenta cuántas pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Planes de servicio con descuento',
            statement: 'La veterinaria ofrece 4 planes de servicio (plan 1 a 4: Baño y Peluquería, Vacunación, Control General, Cirugía). Escribe una función que reciba el número de plan y la cantidad de mascotas atendidas, calcule el precio base × mascotas como subtotal, aplique un descuento según el plan usando switch (Plan 1: 0%, Plan 2: 5%, Plan 3: 10%, Plan 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de tratamientos por costo',
            statement: 'La clínica atendió 6 mascotas con tratamientos de distinto costo. Usando un ciclo for y una estructura if/else if, clasifica cada tratamiento por costo en 4 categorías (Básico: menos de $30; Intermedio: $30 a $80; Avanzado: $80 a $200; Especializado: más de $200), acumula el costo total de los tratamientos y cuenta cuántos son Especializados.',
          },
          {
            order: 4, points: 2.5, title: 'Turnos hasta agotar la agenda',
            statement: 'Se registran turnos uno por uno: para cada turno se ingresa la categoría de servicio (1: consulta general $40; 2: vacunación $90; 3: cirugía menor $220; 4: cirugía mayor $380), hasta que se ingresa 0 (centinela) que indica que se cerró la agenda del día. Usando un ciclo while, acumula la recaudación total del día y cuenta cuántos turnos fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Consultorio Odontológico', order_index: 3,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de tratamiento',
            statement: 'Se registra el tiempo (en horas) que tomó atender a 5 pacientes. La tarifa es: 0 horas: gratis (solo revisión); 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el costo de atención de cada paciente y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Planes de tratamiento con descuento',
            statement: 'El consultorio ofrece 4 planes de tratamiento (plan 1 a 4: Limpieza, Blanqueamiento, Ortodoncia, Implante). Escribe una función que reciba el número de plan y la cantidad de sesiones, calcule el precio base × sesiones como subtotal, aplique un descuento según el plan usando switch (Plan 1: 0%, Plan 2: 5%, Plan 3: 10%, Plan 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de tratamientos por costo',
            statement: 'El consultorio realizó 6 tratamientos con distinto costo. Usando un ciclo for y una estructura if/else if, clasifica cada tratamiento por costo en 4 categorías (Básico: menos de $40; Intermedio: $40 a $100; Avanzado: $100 a $300; Premium: más de $300), acumula el costo total de los tratamientos y cuenta cuántos son Premium.',
          },
          {
            order: 4, points: 2.5, title: 'Turnos hasta agotar la agenda del día',
            statement: 'Se registran turnos uno por uno: para cada turno se ingresa la categoría de tratamiento (1: limpieza $50; 2: extracción $100; 3: endodoncia $260; 4: ortodoncia/implante $420), hasta que se ingresa 0 (centinela) que indica que se cerró la agenda del día. Usando un ciclo while, acumula la recaudación total del día y cuenta cuántos turnos fueron de "alto valor" (más de $300).',
          },
        ],
      },
    ];

    const template = await this.examTemplatesRepo.save(
      this.examTemplatesRepo.create({
        name: templateName,
        description: 'Examen de TypeScript con 4 ejercicios (for+if, switch, for+if, while) y 4 variantes temáticas para evitar copias entre alumnos.',
        language: 'typescript',
        created_by: admin.id,
      }),
    );

    await this.examVersionsRepo.save(
      versions.map((v) =>
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: v.theme_name,
          order_index: v.order_index,
          questions: v.questions,
        }),
      ),
    );
  }

  /**
   * Examen básico de Python: 4 ejercicios (2.5 pts c/u) que cada uno exige explícitamente una
   * estructura distinta — variables+condicionales, bucles, funciones, diccionarios+listas — y
   * 5 variantes temáticas (round-robin) para evitar copias entre alumnos. La rúbrica 60/20/20
   * (funcional/lógica/codificación) la agrega automáticamente `buildPythonExamFiles` en el
   * ENUNCIADO.md de cada variante; "funcional" (que el script corra sin errores) es el criterio
   * de mayor peso.
   */
  private async seedExamTemplatePythonBasico(admin: User) {
    const templateName = 'Python Básico — Variables, Condicionales, Ciclos, Funciones y Estructuras de Datos';
    const exists = await this.examTemplatesRepo.findOne({ where: { name: templateName } });
    if (exists) return;

    // Mismas 4 consignas (mismo orden/estructura exigida) re-temáticas en 5 contextos distintos:
    //   Q1: variables + if/elif/else — clasificar un valor de stock/disponibilidad en 4 rangos
    //   Q2: for sobre una lista     — acumular un total y contar cuántos superan un umbral
    //   Q3: función (def + return)  — calcular un monto a partir de varios parámetros
    //   Q4: lista de diccionarios   — recorrerla para promediar y filtrar por encima del promedio
    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Tienda de Ropa', order_index: 0,
        questions: [
          {
            order: 1, points: 2.5, title: 'Clasificación de stock',
            statement: 'Se registra el precio de venta de una prenda y la cantidad de unidades disponibles en stock. Declara las variables `precio` y `stock` con los valores asignados, y usando una estructura condicional `if/elif/else`, clasifica el stock en: "Agotado" (0 unidades), "Bajo" (1 a 5 unidades), "Normal" (6 a 20 unidades) o "Alto" (más de 20 unidades). Imprime el precio, el stock y la clasificación. Debes usar: declaración de variables y condicionales `if/elif/else`.',
          },
          {
            order: 2, points: 2.5, title: 'Total de ventas del día',
            statement: 'Una tienda registró las ventas (en dólares) de 5 prendas distintas durante el día, guardadas en una lista. Usando un ciclo `for`, recorre la lista para calcular el total vendido y contar cuántas prendas se vendieron en más de $50. Imprime el total y el conteo. Debes usar: un ciclo `for` (bucle) sobre una lista.',
          },
          {
            order: 3, points: 2.5, title: 'Cálculo del total de la compra',
            statement: 'Define una función `calcular_total(precio, cantidad, descuento)` que reciba el precio unitario, la cantidad de prendas compradas y un porcentaje de descuento (0 a 100), calcule el subtotal (precio × cantidad), aplique el descuento y retorne (`return`) el total final. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, parámetros y `return`.',
          },
          {
            order: 4, points: 2.5, title: 'Inventario por encima del promedio',
            statement: 'Representa el inventario de la tienda con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `talla` y `precio` (incluye al menos 4 prendas). Usando un ciclo `for`, recorre la lista para calcular el precio promedio del inventario e imprime el nombre de las prendas cuyo precio sea mayor al promedio. Debes usar: una lista de diccionarios (`dict`) y recorrerla con un ciclo.',
          },
        ],
      },
      {
        theme_name: 'Biblioteca', order_index: 1,
        questions: [
          {
            order: 1, points: 2.5, title: 'Clasificación de disponibilidad',
            statement: 'Se registra el valor de la multa por día de atraso y la cantidad de ejemplares disponibles de un libro. Declara las variables `multa_por_dia` y `ejemplares_disponibles`, y usando una estructura condicional `if/elif/else`, clasifica la disponibilidad en: "Agotado" (0 ejemplares), "Bajo" (1 a 5), "Normal" (6 a 20) o "Alto" (más de 20). Imprime la multa, los ejemplares y la clasificación. Debes usar: declaración de variables y condicionales `if/elif/else`.',
          },
          {
            order: 2, points: 2.5, title: 'Préstamos de la semana',
            statement: 'La biblioteca registró la cantidad de préstamos realizados por día durante 5 días, guardada en una lista. Usando un ciclo `for`, calcula el total de préstamos de la semana y cuenta cuántos días tuvieron más de 10 préstamos. Imprime el total y el conteo. Debes usar: un ciclo `for` (bucle) sobre una lista.',
          },
          {
            order: 3, points: 2.5, title: 'Cálculo de la multa',
            statement: 'Define una función `calcular_multa(dias_atraso, multa_por_dia, es_estudiante)` que reciba los días de atraso en la devolución, el valor de la multa diaria y si el usuario es estudiante (`True`/`False`, aplica 50% de descuento), calcule y retorne (`return`) el monto final de la multa. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, parámetros y `return`.',
          },
          {
            order: 4, points: 2.5, title: 'Libros con pocos ejemplares',
            statement: 'Representa el catálogo de la biblioteca con una lista de diccionarios, donde cada diccionario tiene las claves `titulo`, `autor` y `ejemplares` (incluye al menos 4 libros). Usando un ciclo `for`, recorre la lista para calcular el total de ejemplares disponibles e imprime el título de los libros con menos de 3 ejemplares. Debes usar: una lista de diccionarios (`dict`) y recorrerla con un ciclo.',
          },
        ],
      },
      {
        theme_name: 'Gimnasio', order_index: 2,
        questions: [
          {
            order: 1, points: 2.5, title: 'Clasificación del plan',
            statement: 'Se registra el costo de la mensualidad y el número de clases disponibles en un plan del gimnasio. Declara las variables `costo_mensualidad` y `clases_disponibles`, y usando una estructura condicional `if/elif/else`, clasifica el plan en: "Básico" (1 a 8 clases), "Intermedio" (9 a 16 clases), "Premium" (17 a 30 clases) o "Ilimitado" (más de 30 clases). Imprime el costo, las clases y la clasificación. Debes usar: declaración de variables y condicionales `if/elif/else`.',
          },
          {
            order: 2, points: 2.5, title: 'Asistencia de la semana',
            statement: 'El gimnasio registró la asistencia de 5 clases distintas durante la semana, guardada en una lista. Usando un ciclo `for`, calcula el total de asistentes y cuenta cuántas clases tuvieron más de 15 asistentes. Imprime el total y el conteo. Debes usar: un ciclo `for` (bucle) sobre una lista.',
          },
          {
            order: 3, points: 2.5, title: 'Cálculo de calorías quemadas',
            statement: 'Define una función `calcular_calorias(peso, minutos, intensidad)` que reciba el peso de la persona en kg, los minutos de ejercicio y un factor de intensidad (bajo=3, medio=6, alto=9 calorías por kg por hora), calcule y retorne (`return`) las calorías quemadas aproximadas. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, parámetros y `return`.',
          },
          {
            order: 4, points: 2.5, title: 'Miembros mayores al promedio',
            statement: 'Representa a los miembros del gimnasio con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `plan` y `edad` (incluye al menos 4 miembros). Usando un ciclo `for`, recorre la lista para calcular la edad promedio de los miembros e imprime el nombre de los miembros mayores al promedio. Debes usar: una lista de diccionarios (`dict`) y recorrerla con un ciclo.',
          },
        ],
      },
      {
        theme_name: 'Cafetería', order_index: 3,
        questions: [
          {
            order: 1, points: 2.5, title: 'Clasificación de ventas del día',
            statement: 'Se registra el precio de una bebida y la cantidad de unidades vendidas en el día. Declara las variables `precio` y `unidades_vendidas`, y usando una estructura condicional `if/elif/else`, clasifica las ventas del día en: "Bajas" (1 a 10 unidades), "Normales" (11 a 30 unidades), "Altas" (31 a 60 unidades) o "Excelentes" (más de 60 unidades). Imprime el precio, las unidades y la clasificación. Debes usar: declaración de variables y condicionales `if/elif/else`.',
          },
          {
            order: 2, points: 2.5, title: 'Ventas de la semana',
            statement: 'La cafetería registró el total de ventas (en dólares) de 5 días distintos, guardado en una lista. Usando un ciclo `for`, calcula el total vendido en la semana y cuenta cuántos días se vendió más de $100. Imprime el total y el conteo. Debes usar: un ciclo `for` (bucle) sobre una lista.',
          },
          {
            order: 3, points: 2.5, title: 'Cálculo de la cuenta',
            statement: 'Define una función `calcular_cuenta(precio_bebida, cantidad, propina_porcentaje)` que reciba el precio de la bebida, la cantidad pedida y un porcentaje de propina, calcule el subtotal, la propina y retorne (`return`) el total a pagar. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, parámetros y `return`.',
          },
          {
            order: 4, points: 2.5, title: 'Productos más baratos que el promedio',
            statement: 'Representa el menú de la cafetería con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `categoria` y `precio` (incluye al menos 4 productos). Usando un ciclo `for`, recorre la lista para calcular el precio promedio del menú e imprime el nombre de los productos cuyo precio sea menor al promedio. Debes usar: una lista de diccionarios (`dict`) y recorrerla con un ciclo.',
          },
        ],
      },
      {
        theme_name: 'Taller Mecánico', order_index: 4,
        questions: [
          {
            order: 1, points: 2.5, title: 'Clasificación de inventario',
            statement: 'Se registra el costo de un repuesto y la cantidad disponible en el taller. Declara las variables `costo_repuesto` y `cantidad_disponible`, y usando una estructura condicional `if/elif/else`, clasifica el inventario en: "Agotado" (0 unidades), "Bajo" (1 a 5 unidades), "Normal" (6 a 15 unidades) o "Alto" (más de 15 unidades). Imprime el costo, la cantidad y la clasificación. Debes usar: declaración de variables y condicionales `if/elif/else`.',
          },
          {
            order: 2, points: 2.5, title: 'Facturación de la semana',
            statement: 'El taller registró el costo de 5 reparaciones distintas realizadas en la semana, guardado en una lista. Usando un ciclo `for`, calcula el total facturado en la semana y cuenta cuántas reparaciones costaron más de $80. Imprime el total y el conteo. Debes usar: un ciclo `for` (bucle) sobre una lista.',
          },
          {
            order: 3, points: 2.5, title: 'Cálculo de la factura',
            statement: 'Define una función `calcular_factura(costo_mano_obra, costo_repuestos, iva_porcentaje)` que reciba el costo de mano de obra, el costo de repuestos y el porcentaje de IVA, calcule el subtotal, el IVA y retorne (`return`) el total a pagar. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, parámetros y `return`.',
          },
          {
            order: 4, points: 2.5, title: 'Órdenes por encima del promedio',
            statement: 'Representa las órdenes de trabajo del taller con una lista de diccionarios, donde cada diccionario tiene las claves `vehiculo`, `servicio` y `costo` (incluye al menos 4 órdenes). Usando un ciclo `for`, recorre la lista para calcular el costo total de todas las órdenes e imprime el vehículo de las órdenes cuyo costo sea mayor al promedio. Debes usar: una lista de diccionarios (`dict`) y recorrerla con un ciclo.',
          },
        ],
      },
    ];

    const template = await this.examTemplatesRepo.save(
      this.examTemplatesRepo.create({
        name: templateName,
        description: 'Examen básico de Python con 4 ejercicios (variables+condicionales, bucles, funciones, diccionarios+listas) y 5 variantes temáticas para evitar copias entre alumnos.',
        language: 'python',
        created_by: admin.id,
      }),
    );

    await this.examVersionsRepo.save(
      versions.map((v) =>
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: v.theme_name,
          order_index: v.order_index,
          questions: v.questions,
        }),
      ),
    );
  }

  /**
   * Crea una plantilla de examen "fija" (sin lógica de actualización/merge: si ya existe por
   * `name`, no hace nada) a partir de su lista de variantes ya armada. Evita repetir en cada
   * `seedExamTemplate*` el mismo bloque de "buscar por nombre, crear template, crear versions".
   */
  private async seedFixedExamTemplate(
    admin: User,
    templateName: string,
    description: string,
    language: string,
    versions: {
      theme_name: string;
      order_index: number;
      questions: ExamQuestion[];
      /** Opcionales: para las plantillas cuyo enunciado se entrega como PDF ya subido. */
      statement_type?: StatementType;
      statement_pdf_url?: string;
      statement_pdf_original_name?: string;
    }[],
  ): Promise<void> {
    const exists = await this.examTemplatesRepo.findOne({ where: { name: templateName } });
    if (exists) return;

    const template = await this.examTemplatesRepo.save(
      this.examTemplatesRepo.create({ name: templateName, description, language, created_by: admin.id }),
    );
    await this.examVersionsRepo.save(
      versions.map((v) =>
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: v.theme_name,
          order_index: v.order_index,
          questions: v.questions,
          ...(v.statement_type ? {
            statement_type: v.statement_type,
            statement_pdf_url: v.statement_pdf_url,
            statement_pdf_original_name: v.statement_pdf_original_name,
          } : {}),
        }),
      ),
    );
  }

  /**
   * Examen intermedio de Python: 4 ejercicios (2.5 pts c/u) más exigentes que el básico —
   * ninguno se resuelve solo declarando variables, los 4 exigen cómputo con varios pasos.
   * 5 variantes temáticas para evitar copias entre alumnos.
   *   Q1: match/case (switch) — costo con una fórmula matemática DISTINTA en cada caso
   *       (no solo un % distinto), incluyendo un recargo/cargo condicional en al menos un caso
   *   Q2: match/case (switch) — comisión por nivel, con un bono condicional dentro de un caso
   *       (si el monto supera un umbral) en al menos dos niveles
   *   Q3: función (def/return) + ciclo for — acumula un total, cuenta cuántos superan un
   *       umbral, y calcula además un porcentaje de cumplimiento (3 resultados retornados)
   *   Q4: función (def/return) + ciclo for sobre lista de diccionarios — valor total
   *       (precio × cantidad), promedio, y el elemento de mayor valor individual
   */
  private async seedExamTemplatePythonIntermedio(admin: User) {
    const templateName = 'Python Intermedio — Switch, Funciones y Ciclos con Cómputo';
    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Tienda de Electrónica', order_index: 0,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío según tipo',
            statement: 'Una tienda de electrónica calcula el costo de envío de un pedido según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipo_envio`, `peso_kg` y `distancia_km` con los valores asignados, y usando `match`/`case` (equivalente a switch), calcula el costo de envío según estas fórmulas: Normal (1): `peso_kg * 0.5 + distancia_km * 0.1`; Express (2): `peso_kg * 0.8 + distancia_km * 0.2 + 5.00` (cargo fijo); Internacional (3): `peso_kg * 2.5 + distancia_km * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(peso_kg * 1.0 + distancia_km * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `match`/`case` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'La tienda paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivel_vendedor` y `monto_vendido`, y usando `match`/`case`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `match`/`case`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'La tienda registró el monto vendido por 5 vendedores distintos durante el mes, guardado en una lista. Define una función `procesar_ventas(montos, meta_individual, meta_total)` que, usando un ciclo `for`, recorra la lista para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `meta_individual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `meta_total` (`total_vendido / meta_total * 100`). La función debe retornar (`return`) el total, el conteo y el porcentaje. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista, un condicional `if` dentro del ciclo para contar los que superan el umbral, y `return` con varios valores.',
          },
          {
            order: 4, points: 2.5, title: 'Producto más valioso del inventario',
            statement: 'La tienda representa su inventario con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `precio` y `cantidad` (incluye al menos 4 productos). Define una función `analizar_inventario(productos)` que, usando un ciclo `for`, recorra la lista para calcular el valor total del inventario (la suma de `precio * cantidad` de cada producto), el precio promedio de los productos, y determine cuál producto tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar (`return`) el valor total, el promedio y el nombre del producto más valioso. Imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista de diccionarios, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y `return` con varios valores.',
          },
        ],
      },
      {
        theme_name: 'Agencia de Transporte', order_index: 1,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de pasaje según tipo de servicio',
            statement: 'Una agencia de buses interprovinciales calcula el costo de un boleto según el tipo de servicio elegido (código 1 a 4: Económico, Ejecutivo, Internacional, Nocturno), la distancia del viaje en kilómetros y el número de pasajeros del grupo. Declara las variables `tipo_servicio`, `distancia_km` y `num_pasajeros`, y usando `match`/`case` (equivalente a switch), calcula el costo total según estas fórmulas: Económico (1): `distancia_km * 0.08 * num_pasajeros`; Ejecutivo (2): `distancia_km * 0.15 * num_pasajeros + 3.00` (cargo fijo por reserva); Internacional (3): `distancia_km * 0.20 * num_pasajeros`, y si el grupo supera los 10 pasajeros se aplica un descuento del 10% sobre ese resultado; Nocturno (4): `(distancia_km * 0.10 * num_pasajeros) * 1.2` (recargo nocturno). Imprime el tipo de servicio, la distancia, los pasajeros y el costo final calculado. Debes usar: declaración de variables, `match`/`case` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de agente de ventas por nivel',
            statement: 'La agencia paga comisiones a sus agentes de venta de boletos según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivel_agente` y `monto_vendido`, y usando `match`/`case`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `match`/`case`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas de boletos',
            statement: 'La agencia registró el monto vendido por 5 agentes distintos durante el mes, guardado en una lista. Define una función `procesar_ventas(montos, meta_individual, meta_total)` que, usando un ciclo `for`, recorra la lista para calcular el total vendido por todo el equipo, cuente cuántos agentes superaron su `meta_individual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `meta_total` (`total_vendido / meta_total * 100`). La función debe retornar (`return`) el total, el conteo y el porcentaje. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista, un condicional `if` dentro del ciclo para contar los que superan el umbral, y `return` con varios valores.',
          },
          {
            order: 4, points: 2.5, title: 'Ruta más rentable',
            statement: 'La agencia representa sus rutas con una lista de diccionarios, donde cada diccionario tiene las claves `ruta`, `precio` y `pasajeros` (incluye al menos 4 rutas). Define una función `analizar_rutas(rutas)` que, usando un ciclo `for`, recorra la lista para calcular el ingreso total de todas las rutas (la suma de `precio * pasajeros` de cada una), el precio promedio de los boletos, y determine cuál ruta generó el mayor ingreso individual (`precio * pasajeros`). La función debe retornar (`return`) el ingreso total, el promedio y el nombre de la ruta más rentable. Imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista de diccionarios, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y `return` con varios valores.',
          },
        ],
      },
      {
        theme_name: 'Restaurante', order_index: 2,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de domicilio según tipo de entrega',
            statement: 'Un restaurante calcula el costo de domicilio de un pedido según el tipo de entrega elegido (código 1 a 4: Estándar, Express, Zona Lejana, Evento), el peso del pedido en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipo_entrega`, `peso_kg` y `distancia_km`, y usando `match`/`case` (equivalente a switch), calcula el costo de domicilio según estas fórmulas: Estándar (1): `peso_kg * 0.5 + distancia_km * 0.1`; Express (2): `peso_kg * 0.8 + distancia_km * 0.2 + 5.00` (cargo fijo); Zona Lejana (3): `peso_kg * 2.5 + distancia_km * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Evento (4): `(peso_kg * 1.0 + distancia_km * 0.3) * 1.2`. Imprime el tipo de entrega, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `match`/`case` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de mesero por nivel',
            statement: 'El restaurante paga comisiones a sus meseros según su nivel de experiencia (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivel_mesero` y `monto_vendido`, y usando `match`/`case`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `match`/`case`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas del restaurante',
            statement: 'El restaurante registró el monto vendido por 5 meseros distintos durante el mes, guardado en una lista. Define una función `procesar_ventas(montos, meta_individual, meta_total)` que, usando un ciclo `for`, recorra la lista para calcular el total vendido por todo el equipo, cuente cuántos meseros superaron su `meta_individual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `meta_total` (`total_vendido / meta_total * 100`). La función debe retornar (`return`) el total, el conteo y el porcentaje. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista, un condicional `if` dentro del ciclo para contar los que superan el umbral, y `return` con varios valores.',
          },
          {
            order: 4, points: 2.5, title: 'Plato más rentable del menú',
            statement: 'El restaurante representa su menú con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `precio` y `cantidad_vendida` (incluye al menos 4 platos). Define una función `analizar_menu(platos)` que, usando un ciclo `for`, recorra la lista para calcular el ingreso total del menú (la suma de `precio * cantidad_vendida` de cada plato), el precio promedio de los platos, y determine cuál plato generó el mayor ingreso individual (`precio * cantidad_vendida`). La función debe retornar (`return`) el ingreso total, el promedio y el nombre del plato más rentable. Imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista de diccionarios, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y `return` con varios valores.',
          },
        ],
      },
      {
        theme_name: 'Hotel', order_index: 3,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de hospedaje según tipo de habitación',
            statement: 'Un hotel calcula el costo de una reserva según el tipo de habitación elegido (código 1 a 4: Estándar, Ejecutiva, Suite, Presidencial), el número de noches y el número de huéspedes. Declara las variables `tipo_habitacion`, `noches` y `num_huespedes`, y usando `match`/`case` (equivalente a switch), calcula el costo total según estas fórmulas: Estándar (1): `noches * 40 + num_huespedes * 5`; Ejecutiva (2): `noches * 70 + num_huespedes * 8 + 10.00` (cargo fijo de servicio); Suite (3): `noches * 120 + num_huespedes * 10`, y si el número de huéspedes supera los 4 se aplica un recargo adicional del 15% sobre ese resultado; Presidencial (4): `(noches * 200 + num_huespedes * 15) * 1.2`. Imprime el tipo de habitación, las noches, los huéspedes y el costo final calculado. Debes usar: declaración de variables, `match`/`case` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de recepcionista por nivel',
            statement: 'El hotel paga comisiones a sus recepcionistas según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) por el monto en reservas que gestionaron en el mes. Declara las variables `nivel_recepcionista` y `monto_gestionado`, y usando `match`/`case`, calcula la comisión: Junior (1): 4% del monto gestionado; Intermedio (2): 6% del monto gestionado; Senior (3): 8% del monto gestionado, más un bono de $50 si el monto gestionado supera los $1000; Experto (4): 10% del monto gestionado, más un bono de $100 si el monto gestionado supera los $1500. Imprime el nivel, el monto gestionado y la comisión total (porcentaje más bono, si aplica). Debes usar: `match`/`case`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de reservas',
            statement: 'El hotel registró el monto en reservas gestionado por 5 recepcionistas distintos durante el mes, guardado en una lista. Define una función `procesar_ventas(montos, meta_individual, meta_total)` que, usando un ciclo `for`, recorra la lista para calcular el total gestionado por todo el equipo, cuente cuántos recepcionistas superaron su `meta_individual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `meta_total` (`total_gestionado / meta_total * 100`). La función debe retornar (`return`) el total, el conteo y el porcentaje. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista, un condicional `if` dentro del ciclo para contar los que superan el umbral, y `return` con varios valores.',
          },
          {
            order: 4, points: 2.5, title: 'Tipo de habitación más rentable',
            statement: 'El hotel representa su oferta de habitaciones con una lista de diccionarios, donde cada diccionario tiene las claves `tipo`, `precio` y `noches_reservadas` (incluye al menos 4 tipos). Define una función `analizar_habitaciones(habitaciones)` que, usando un ciclo `for`, recorra la lista para calcular el ingreso total de todas las habitaciones (la suma de `precio * noches_reservadas` de cada tipo), el precio promedio por noche, y determine cuál tipo de habitación generó el mayor ingreso individual (`precio * noches_reservadas`). La función debe retornar (`return`) el ingreso total, el promedio y el nombre del tipo más rentable. Imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista de diccionarios, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y `return` con varios valores.',
          },
        ],
      },
      {
        theme_name: 'Farmacia', order_index: 4,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de domicilio de medicamentos según tipo de entrega',
            statement: 'Una farmacia calcula el costo de domicilio de un pedido de medicamentos según el tipo de entrega elegido (código 1 a 4: Estándar, Express, Urgente, Nocturno), el peso del pedido en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipo_entrega`, `peso_kg` y `distancia_km`, y usando `match`/`case` (equivalente a switch), calcula el costo de domicilio según estas fórmulas: Estándar (1): `peso_kg * 0.5 + distancia_km * 0.1`; Express (2): `peso_kg * 0.8 + distancia_km * 0.2 + 5.00` (cargo fijo); Urgente (3): `peso_kg * 2.5 + distancia_km * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Nocturno (4): `(peso_kg * 1.0 + distancia_km * 0.3) * 1.2`. Imprime el tipo de entrega, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `match`/`case` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor de farmacia por nivel',
            statement: 'La farmacia paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivel_vendedor` y `monto_vendido`, y usando `match`/`case`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `match`/`case`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas de la farmacia',
            statement: 'La farmacia registró el monto vendido por 5 vendedores distintos durante el mes, guardado en una lista. Define una función `procesar_ventas(montos, meta_individual, meta_total)` que, usando un ciclo `for`, recorra la lista para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `meta_individual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `meta_total` (`total_vendido / meta_total * 100`). La función debe retornar (`return`) el total, el conteo y el porcentaje. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista, un condicional `if` dentro del ciclo para contar los que superan el umbral, y `return` con varios valores.',
          },
          {
            order: 4, points: 2.5, title: 'Medicamento más rentable del inventario',
            statement: 'La farmacia representa su inventario con una lista de diccionarios, donde cada diccionario tiene las claves `nombre`, `precio` y `cantidad` (incluye al menos 4 medicamentos). Define una función `analizar_inventario(medicamentos)` que, usando un ciclo `for`, recorra la lista para calcular el valor total del inventario (la suma de `precio * cantidad` de cada medicamento), el precio promedio, y determine cuál medicamento tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar (`return`) el valor total, el promedio y el nombre del medicamento más rentable. Imprime los resultados. Debes usar: una función definida con `def`, un ciclo `for` sobre una lista de diccionarios, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y `return` con varios valores.',
          },
        ],
      },
    ];

    await this.seedFixedExamTemplate(
      admin,
      templateName,
      'Examen intermedio de Python con 4 ejercicios de cómputo real (match/case, funciones y ciclos) y 5 variantes temáticas para evitar copias entre alumnos.',
      'python',
      versions,
    );
  }

  private async seedExamTemplateTypeScriptV2(admin: User) {
    const templateName = 'Estructuras de Control, Ciclos y Switch (Variante 2)';

    // Misma dificultad/estructura/números que la plantilla original, con vocabulario nuevo:
    //   Q1: for + if/else if — tarifa por horas (0h gratis, 1-2h $1.50/h, 3-5h $1.00/h, >5h $8.00 fijo)
    //   Q2: switch — 4 planes/tipos con descuento (0%, 5%, 10%, 15%)
    //   Q3: for + if/else if — clasifica 6 elementos por precio en 4 segmentos
    //   Q4: while (centinela 0) — tarifa por categoría (1-4), cuenta reservas de "alto valor" (> $300)
    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Ferretería', order_index: 0,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de despacho a domicilio',
            statement: 'Se registra el tiempo estimado (en horas) de despacho de 5 pedidos de la ferretería. La tarifa de despacho es: 0 horas: gratis (retiro en tienda); 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el costo de despacho de cada pedido y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Tipos de cliente con descuento',
            statement: 'La ferretería clasifica a sus clientes en 4 tipos (tipo 1 a 4: Particular, Contratista, Mayorista, Constructora). Escribe una función que reciba el tipo de cliente y el monto de la compra, calcule el subtotal (se recibe directamente como monto de compra), aplique un descuento según el tipo usando switch (Tipo 1: 0%, Tipo 2: 5%, Tipo 3: 10%, Tipo 4: 15%), y devuelva un objeto con subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de productos por precio',
            statement: 'La ferretería tiene 6 productos con distintos precios. Usando un ciclo for y una estructura if/else if, clasifica cada producto por precio en 4 categorías (Económico: menos de $10; Estándar: $10 a $20; Profesional: $20 a $35; Premium: más de $35), acumula el valor total del inventario y cuenta cuántos productos son de categoría Premium.',
          },
          {
            order: 4, points: 2.5, title: 'Ventas en caja hasta el cierre',
            statement: 'Se registran ventas en caja una por una: para cada venta se ingresa la categoría de producto (1: herramienta manual $80; 2: herramienta eléctrica $150; 3: material de construcción $280; 4: maquinaria pesada $450), hasta que se ingresa 0 (centinela) que indica el cierre de caja. Usando un ciclo while, acumula la recaudación total del día y cuenta cuántas ventas fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Gimnasio', order_index: 1,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de uso de sala de pesas',
            statement: 'Se registra el tiempo (en horas) que 5 socios permanecieron en la sala de pesas. La tarifa adicional (fuera de la membresía básica) es: 0 horas: gratis; 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el cargo adicional de cada socio y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Planes de membresía con descuento',
            statement: 'El gimnasio ofrece 4 planes de membresía (plan 1 a 4: Mensual, Trimestral, Semestral, Anual). Escribe una función que reciba el número de plan y la cantidad de meses, calcule el precio base × meses como subtotal, aplique un descuento según el plan usando switch (Plan 1: 0%, Plan 2: 5%, Plan 3: 10%, Plan 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de clases por costo',
            statement: 'El gimnasio ofrece 6 clases grupales con distinto costo. Usando un ciclo for y una estructura if/else if, clasifica cada clase por costo en 4 categorías (Básica: menos de $10; Estándar: $10 a $20; Especializada: $20 a $35; Premium: más de $35), acumula el costo total de las clases y cuenta cuántas son Premium.',
          },
          {
            order: 4, points: 2.5, title: 'Inscripciones hasta agotar cupos',
            statement: 'Se registran inscripciones a clases una por una: para cada inscripción se ingresa la categoría de clase (1: yoga $50; 2: spinning $100; 3: crossfit $260; 4: entrenamiento personalizado $420), hasta que se ingresa 0 (centinela) que indica que se agotaron los cupos del día. Usando un ciclo while, acumula la recaudación total y cuenta cuántas inscripciones fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Lavandería', order_index: 2,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa de servicio urgente',
            statement: 'Se registra el tiempo (en horas) que tomó procesar 5 pedidos de lavandería con servicio urgente. La tarifa urgente es: 0 horas: gratis (servicio normal); 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el cargo urgente de cada pedido y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Tipos de prenda con descuento',
            statement: 'La lavandería clasifica las prendas en 4 tipos (tipo 1 a 4: Ropa Casual, Ropa Formal, Edredones, Cortinas). Escribe una función que reciba el tipo de prenda y la cantidad de piezas, calcule el precio base × piezas como subtotal, aplique un descuento según el tipo usando switch (Tipo 1: 0%, Tipo 2: 5%, Tipo 3: 10%, Tipo 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de pedidos por costo',
            statement: 'La lavandería procesó 6 pedidos con distinto costo. Usando un ciclo for y una estructura if/else if, clasifica cada pedido por costo en 4 categorías (Básico: menos de $10; Estándar: $10 a $20; Grande: $20 a $35; Premium: más de $35), acumula el costo total de los pedidos y cuenta cuántos son Premium.',
          },
          {
            order: 4, points: 2.5, title: 'Entregas hasta cerrar el turno',
            statement: 'Se registran entregas de pedidos una por una: para cada entrega se ingresa la categoría del servicio (1: lavado simple $50; 2: lavado y planchado $100; 3: tintorería $260; 4: edredones/cortinas $420), hasta que se ingresa 0 (centinela) que indica el cierre del turno. Usando un ciclo while, acumula la recaudación total del turno y cuenta cuántas entregas fueron de "alto valor" (más de $300).',
          },
        ],
      },
      {
        theme_name: 'Parqueadero', order_index: 3,
        questions: [
          {
            order: 1, points: 2.5, title: 'Tarifa por tiempo de estacionamiento',
            statement: 'Se registra el tiempo (en horas) que permanecieron estacionados 5 vehículos. La tarifa es: 0 horas: gratis (primeros minutos de cortesía); 1 a 2 horas: $1.50 por hora; 3 a 5 horas: $1.00 por hora; más de 5 horas: tarifa fija de $8.00. Usando un ciclo for y una estructura if/else if, calcula el cargo de cada vehículo y cuenta cuántos pagaron la tarifa fija máxima ($8.00).',
          },
          {
            order: 2, points: 2.5, title: 'Tipos de vehículo con descuento',
            statement: 'El parqueadero clasifica los vehículos en 4 tipos (tipo 1 a 4: Auto, Moto, Camioneta, Camión). Escribe una función que reciba el tipo de vehículo y la cantidad de días de plan mensual, calcule el precio base × días como subtotal, aplique un descuento según el tipo usando switch (Tipo 1: 0%, Tipo 2: 5%, Tipo 3: 10%, Tipo 4: 15%), y devuelva un objeto con precioBase, subtotal, descuento y total.',
          },
          {
            order: 3, points: 2.5, title: 'Clasificación de espacios por tarifa mensual',
            statement: 'El parqueadero ofrece 6 tipos de espacio con distinta tarifa mensual. Usando un ciclo for y una estructura if/else if, clasifica cada espacio por tarifa en 4 categorías (Económico: menos de $10; Estándar: $10 a $20; Cubierto: $20 a $35; VIP: más de $35), acumula el valor total de los espacios y cuenta cuántos son VIP.',
          },
          {
            order: 4, points: 2.5, title: 'Cobros hasta el cierre del día',
            statement: 'Se registran cobros de salida uno por uno: para cada cobro se ingresa la categoría del vehículo (1: moto $50; 2: auto $100; 3: camioneta $260; 4: camión $420), hasta que se ingresa 0 (centinela) que indica el cierre del día. Usando un ciclo while, acumula la recaudación total del día y cuenta cuántos cobros fueron de "alto valor" (más de $300).',
          },
        ],
      },
    ];

    await this.seedFixedExamTemplate(
      admin,
      templateName,
      'Segunda plantilla de TypeScript con 4 ejercicios (for+if, switch, for+if, while) y 4 variantes temáticas nuevas, misma dificultad que la plantilla original.',
      'typescript',
      versions,
    );
  }

  /**
   * Examen intermedio de TypeScript, misma dificultad y forma que `seedExamTemplatePythonIntermedio`
   * (switch, funciones y ciclos con cómputo real), traducido a los modismos de TypeScript:
   *   Q1: switch — costo con una fórmula matemática DISTINTA en cada caso, con un recargo
   *       condicional (if) en al menos un caso
   *   Q2: switch — comisión por nivel, con un bono condicional (if) en al menos dos niveles
   *   Q3: función con ciclo for sobre number[] — acumula un total, cuenta cuántos superan un
   *       umbral, y calcula un porcentaje de cumplimiento; retorna un objeto con los 3 valores
   *   Q4: función con ciclo for sobre un array de objetos — valor total (precio × cantidad),
   *       promedio, y el elemento de mayor valor individual; retorna un objeto con los 3 valores
   * 5 variantes temáticas nuevas (pedidos a domicilio de distintos negocios), para evitar
   * copias entre alumnos.
   */
  private async seedExamTemplateTypeScriptIntermedio(admin: User) {
    const templateName = 'TypeScript Intermedio — Switch, Funciones y Ciclos con Cómputo';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Librería', order_index: 0,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío de pedido de libros',
            statement: 'Una librería calcula el costo de envío de un pedido según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipoEnvio`, `pesoKg` y `distanciaKm` con los valores asignados, y usando `switch`, calcula el costo de envío según estas fórmulas: Normal (1): `pesoKg * 0.5 + distanciaKm * 0.1`; Express (2): `pesoKg * 0.8 + distanciaKm * 0.2 + 5.00` (cargo fijo); Internacional (3): `pesoKg * 2.5 + distanciaKm * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(pesoKg * 1.0 + distanciaKm * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `switch` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'La librería paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivelVendedor` y `montoVendido`, y usando `switch`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `switch`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'La librería registró el monto vendido por 5 vendedores distintos durante el mes, guardado en un arreglo. Define una función `procesarVentas(montos: number[], metaIndividual: number, metaTotal: number)` que, usando un ciclo `for`, recorra el arreglo para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `metaIndividual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `metaTotal` (`totalVendido / metaTotal * 100`). La función debe retornar un objeto con `total`, `conteo` y `porcentaje`. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo, un condicional `if` dentro del ciclo para contar los que superan el umbral, y el objeto de retorno con los 3 valores.',
          },
          {
            order: 4, points: 2.5, title: 'Libro más valioso del inventario',
            statement: 'La librería representa su inventario con un arreglo de objetos, donde cada objeto tiene las propiedades `nombre`, `precio` y `cantidad` (incluye al menos 4 libros). Define una función `analizarInventario(libros: { nombre: string; precio: number; cantidad: number }[])` que, usando un ciclo `for`, recorra el arreglo para calcular el valor total del inventario (la suma de `precio * cantidad` de cada libro), el precio promedio de los libros, y determine cuál libro tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar un objeto con `valorTotal`, `promedio` y `nombreMasValioso`. Imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo de objetos, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y el objeto de retorno con los 3 valores.',
          },
        ],
      },
      {
        theme_name: 'Tienda de Mascotas', order_index: 1,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío de pedido de alimento',
            statement: 'Una tienda de mascotas calcula el costo de envío de un pedido de alimento según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipoEnvio`, `pesoKg` y `distanciaKm`, y usando `switch`, calcula el costo de envío según estas fórmulas: Normal (1): `pesoKg * 0.5 + distanciaKm * 0.1`; Express (2): `pesoKg * 0.8 + distanciaKm * 0.2 + 5.00` (cargo fijo); Internacional (3): `pesoKg * 2.5 + distanciaKm * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(pesoKg * 1.0 + distanciaKm * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `switch` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'La tienda de mascotas paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivelVendedor` y `montoVendido`, y usando `switch`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `switch`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'La tienda de mascotas registró el monto vendido por 5 vendedores distintos durante el mes, guardado en un arreglo. Define una función `procesarVentas(montos: number[], metaIndividual: number, metaTotal: number)` que, usando un ciclo `for`, recorra el arreglo para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `metaIndividual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `metaTotal` (`totalVendido / metaTotal * 100`). La función debe retornar un objeto con `total`, `conteo` y `porcentaje`. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo, un condicional `if` dentro del ciclo para contar los que superan el umbral, y el objeto de retorno con los 3 valores.',
          },
          {
            order: 4, points: 2.5, title: 'Producto más valioso del inventario',
            statement: 'La tienda de mascotas representa su inventario con un arreglo de objetos, donde cada objeto tiene las propiedades `nombre`, `precio` y `cantidad` (incluye al menos 4 productos). Define una función `analizarInventario(productos: { nombre: string; precio: number; cantidad: number }[])` que, usando un ciclo `for`, recorra el arreglo para calcular el valor total del inventario (la suma de `precio * cantidad` de cada producto), el precio promedio de los productos, y determine cuál producto tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar un objeto con `valorTotal`, `promedio` y `nombreMasValioso`. Imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo de objetos, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y el objeto de retorno con los 3 valores.',
          },
        ],
      },
      {
        theme_name: 'Papelería', order_index: 2,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío de pedido de útiles escolares',
            statement: 'Una papelería calcula el costo de envío de un pedido de útiles escolares según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipoEnvio`, `pesoKg` y `distanciaKm`, y usando `switch`, calcula el costo de envío según estas fórmulas: Normal (1): `pesoKg * 0.5 + distanciaKm * 0.1`; Express (2): `pesoKg * 0.8 + distanciaKm * 0.2 + 5.00` (cargo fijo); Internacional (3): `pesoKg * 2.5 + distanciaKm * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(pesoKg * 1.0 + distanciaKm * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `switch` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'La papelería paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivelVendedor` y `montoVendido`, y usando `switch`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `switch`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'La papelería registró el monto vendido por 5 vendedores distintos durante el mes, guardado en un arreglo. Define una función `procesarVentas(montos: number[], metaIndividual: number, metaTotal: number)` que, usando un ciclo `for`, recorra el arreglo para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `metaIndividual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `metaTotal` (`totalVendido / metaTotal * 100`). La función debe retornar un objeto con `total`, `conteo` y `porcentaje`. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo, un condicional `if` dentro del ciclo para contar los que superan el umbral, y el objeto de retorno con los 3 valores.',
          },
          {
            order: 4, points: 2.5, title: 'Artículo más valioso del inventario',
            statement: 'La papelería representa su inventario con un arreglo de objetos, donde cada objeto tiene las propiedades `nombre`, `precio` y `cantidad` (incluye al menos 4 artículos). Define una función `analizarInventario(articulos: { nombre: string; precio: number; cantidad: number }[])` que, usando un ciclo `for`, recorra el arreglo para calcular el valor total del inventario (la suma de `precio * cantidad` de cada artículo), el precio promedio de los artículos, y determine cuál artículo tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar un objeto con `valorTotal`, `promedio` y `nombreMasValioso`. Imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo de objetos, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y el objeto de retorno con los 3 valores.',
          },
        ],
      },
      {
        theme_name: 'Supermercado', order_index: 3,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío de pedido de víveres',
            statement: 'Un supermercado calcula el costo de envío de un pedido de víveres según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipoEnvio`, `pesoKg` y `distanciaKm`, y usando `switch`, calcula el costo de envío según estas fórmulas: Normal (1): `pesoKg * 0.5 + distanciaKm * 0.1`; Express (2): `pesoKg * 0.8 + distanciaKm * 0.2 + 5.00` (cargo fijo); Internacional (3): `pesoKg * 2.5 + distanciaKm * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(pesoKg * 1.0 + distanciaKm * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `switch` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'El supermercado paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivelVendedor` y `montoVendido`, y usando `switch`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `switch`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'El supermercado registró el monto vendido por 5 vendedores distintos durante el mes, guardado en un arreglo. Define una función `procesarVentas(montos: number[], metaIndividual: number, metaTotal: number)` que, usando un ciclo `for`, recorra el arreglo para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `metaIndividual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `metaTotal` (`totalVendido / metaTotal * 100`). La función debe retornar un objeto con `total`, `conteo` y `porcentaje`. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo, un condicional `if` dentro del ciclo para contar los que superan el umbral, y el objeto de retorno con los 3 valores.',
          },
          {
            order: 4, points: 2.5, title: 'Producto más valioso del inventario',
            statement: 'El supermercado representa su inventario con un arreglo de objetos, donde cada objeto tiene las propiedades `nombre`, `precio` y `cantidad` (incluye al menos 4 productos). Define una función `analizarInventario(productos: { nombre: string; precio: number; cantidad: number }[])` que, usando un ciclo `for`, recorra el arreglo para calcular el valor total del inventario (la suma de `precio * cantidad` de cada producto), el precio promedio de los productos, y determine cuál producto tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar un objeto con `valorTotal`, `promedio` y `nombreMasValioso`. Imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo de objetos, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y el objeto de retorno con los 3 valores.',
          },
        ],
      },
      {
        theme_name: 'Juguetería', order_index: 4,
        questions: [
          {
            order: 1, points: 2.5, title: 'Costo de envío de pedido de juguetes',
            statement: 'Una juguetería calcula el costo de envío de un pedido según el tipo de envío elegido (código 1 a 4: Normal, Express, Internacional, Mismo Día), el peso del paquete en kilogramos y la distancia de entrega en kilómetros. Declara las variables `tipoEnvio`, `pesoKg` y `distanciaKm`, y usando `switch`, calcula el costo de envío según estas fórmulas: Normal (1): `pesoKg * 0.5 + distanciaKm * 0.1`; Express (2): `pesoKg * 0.8 + distanciaKm * 0.2 + 5.00` (cargo fijo); Internacional (3): `pesoKg * 2.5 + distanciaKm * 0.05`, y si el peso supera los 20 kg se aplica un recargo adicional del 15% sobre ese resultado; Mismo Día (4): `(pesoKg * 1.0 + distanciaKm * 0.3) * 1.2`. Imprime el tipo de envío, el peso, la distancia y el costo final calculado. Debes usar: declaración de variables, `switch` con un cálculo distinto en cada caso, y un condicional `if` dentro del caso correspondiente para aplicar el recargo.',
          },
          {
            order: 2, points: 2.5, title: 'Comisión de vendedor por nivel',
            statement: 'La juguetería paga comisiones a sus vendedores según su nivel (código 1 a 4: Junior, Intermedio, Senior, Experto) y el monto total vendido en el mes. Declara las variables `nivelVendedor` y `montoVendido`, y usando `switch`, calcula la comisión: Junior (1): 4% del monto vendido; Intermedio (2): 6% del monto vendido; Senior (3): 8% del monto vendido, más un bono de $50 si el monto vendido supera los $1000; Experto (4): 10% del monto vendido, más un bono de $100 si el monto vendido supera los $1500. Imprime el nivel, el monto vendido y la comisión total (porcentaje más bono, si aplica). Debes usar: `switch`, y un condicional `if` dentro de al menos un caso para aplicar el bono.',
          },
          {
            order: 3, points: 2.5, title: 'Cumplimiento de meta de ventas',
            statement: 'La juguetería registró el monto vendido por 5 vendedores distintos durante el mes, guardado en un arreglo. Define una función `procesarVentas(montos: number[], metaIndividual: number, metaTotal: number)` que, usando un ciclo `for`, recorra el arreglo para calcular el total vendido por todo el equipo, cuente cuántos vendedores superaron su `metaIndividual`, y calcule el porcentaje de cumplimiento del equipo respecto a la `metaTotal` (`totalVendido / metaTotal * 100`). La función debe retornar un objeto con `total`, `conteo` y `porcentaje`. Llama a la función al menos 2 veces con distintos valores e imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo, un condicional `if` dentro del ciclo para contar los que superan el umbral, y el objeto de retorno con los 3 valores.',
          },
          {
            order: 4, points: 2.5, title: 'Juguete más valioso del inventario',
            statement: 'La juguetería representa su inventario con un arreglo de objetos, donde cada objeto tiene las propiedades `nombre`, `precio` y `cantidad` (incluye al menos 4 juguetes). Define una función `analizarInventario(juguetes: { nombre: string; precio: number; cantidad: number }[])` que, usando un ciclo `for`, recorra el arreglo para calcular el valor total del inventario (la suma de `precio * cantidad` de cada juguete), el precio promedio de los juguetes, y determine cuál juguete tiene el mayor valor total individual (`precio * cantidad`). La función debe retornar un objeto con `valorTotal`, `promedio` y `nombreMasValioso`. Imprime los resultados. Debes usar: una función, un ciclo `for` sobre un arreglo de objetos, un condicional `if` dentro del ciclo para comparar y determinar el de mayor valor, y el objeto de retorno con los 3 valores.',
          },
        ],
      },
    ];

    await this.seedFixedExamTemplate(
      admin,
      templateName,
      'Examen intermedio de TypeScript con 4 ejercicios de cómputo real (switch, funciones y ciclos) y 5 variantes temáticas para evitar copias entre alumnos. Misma dificultad que "Python Intermedio".',
      'typescript',
      versions,
    );
  }

  /**
   * Examen básico de Kotlin, con la MISMA dificultad y forma que
   * `seedExamTemplateTypeScriptIntermedio` (cómputo real con condicionales, ciclos y funciones),
   * traducido a los modismos de Kotlin y con el reparto de puntaje 2/2/3/3 (10 pts):
   *   Q1 (2 pts): ciclo `for` + `when` con una tarifa distinta por caso + `if` de recargo
   *   Q2 (2 pts): ciclo `for` + cadena `if / else if / else` sobre rangos numéricos
   *   Q3 (3 pts): función + ciclo `for` sobre `List<Double>` → `data class` con total, conteo y promedio
   *   Q4 (3 pts): función + ciclo `for` sobre una lista de `data class` + `MutableMap` como contador
   * La rúbrica 50/50 (escritura de código / ejecución) la agrega automáticamente
   * `buildScriptExamFiles` en el ENUNCIADO.md de cada variante, desde `RUBRIC_ESCRITURA_EJECUCION`.
   * 5 variantes temáticas (round-robin) con negocios que no usa ninguna otra plantilla.
   */
  private async seedExamTemplateKotlinBasico(admin: User) {
    // Las 4 consignas son las mismas en las 5 variantes — misma estructura exigida y los mismos
    // números, para que la dificultad sea idéntica — y solo cambia el negocio. Por eso cada
    // variante es una fila de datos y los enunciados salen de un único builder: ajustar una
    // consigna no obliga a repetir el cambio 5 veces.
    const versions = KOTLIN_EXAM_THEMES.map((theme, index) => ({
      theme_name: theme.theme_name,
      order_index: index,
      questions: buildKotlinExamQuestions(theme),
    }));

    await this.seedFixedExamTemplate(
      admin,
      'Kotlin Básico — Condicionales, Ciclos y Funciones',
      'Examen básico de Kotlin con 4 ejercicios (2 + 2 + 3 + 3 = 10 pts): condicionales y ciclos en los dos primeros, funciones y ciclos en los dos últimos. 5 variantes temáticas para evitar copias entre alumnos. Misma dificultad que "TypeScript Intermedio".',
      'kotlin',
      versions,
    );
  }

  /**
   * Examen de JavaScript sobre DOM, ciclos y CRUD: 3 ejercicios (2.5 + 2.5 + 5 = 10 pts) y 5
   * variantes temáticas. Mismo esqueleto que el "Taller práctico de JavaScript" de Programación III.
   *
   * Los tres ejercicios viven en UNA sola página con menú (`nav.js`), igual que los exámenes
   * `html` y `html-array`: la vista previa del playground renderiza siempre el primer `.html` del
   * proyecto, así que una carpeta por ejercicio dejaría al alumno sin poder ver el 2 y el 3.
   * El andamiaje y las consignas salen de la misma tabla de temas (`js-dom-crud-exam.ts`), para
   * que enunciado y archivos no puedan desincronizarse.
   */
  private async seedExamTemplateJsDomCrud(admin: User) {
    // El enunciado se entrega como PDF dentro del proyecto, igual que el examen de maquetación:
    // los archivos viven en `uploads/playground-statements/` versionados junto al código.
    const pdfs: Record<string, [string, string]> = {
      'Estación de Bomberos': ['/uploads/playground-statements/2647814c-099a-40d9-a2da-239526695318.pdf', 'examen-js-bomberos.pdf'],
      'Refugio de Animales': ['/uploads/playground-statements/013ee592-9694-48e6-bbb9-6d60230ea885.pdf', 'examen-js-refugio.pdf'],
      'Museo': ['/uploads/playground-statements/38361e34-223e-4d3a-b739-663c3c9ad1a5.pdf', 'examen-js-museo.pdf'],
      'Aerolínea': ['/uploads/playground-statements/5249372c-3900-48c2-87f7-52aef0ff29f5.pdf', 'examen-js-aerolinea.pdf'],
      'Laboratorio': ['/uploads/playground-statements/1713d6ea-a6e1-4c53-b3e0-ebd352092517.pdf', 'examen-js-laboratorio.pdf'],
    };

    const versions = JS_DOM_CRUD_TEMAS.map((tema, index) => ({
      theme_name: tema,
      order_index: index,
      questions: buildJsDomCrudQuestions(tema),
      statement_type: 'pdf' as const,
      statement_pdf_url: pdfs[tema][0],
      statement_pdf_original_name: pdfs[tema][1],
    }));

    await this.seedFixedExamTemplate(
      admin,
      'JavaScript — DOM, Ciclos y CRUD',
      'Examen de JavaScript con 3 ejercicios (manipulación del DOM con condicionales y ciclos, tabla dinámica sobre un arreglo de objetos, y CRUD completo en memoria) y 5 variantes temáticas. El CRUD trae resuelta la función que renderiza la lista; el alumno escribe crear, editar y eliminar.',
      'js-dom-crud',
      versions,
    );
  }

  /**
   * Segunda tanda de 5 variantes temáticas para el mismo examen de JavaScript (DOM, ciclos y
   * CRUD): mismo andamiaje y mismas tres consignas (`js-dom-crud-exam.ts`), solo cambia el
   * vocabulario — para asignarla a un curso que ya rindió la primera tanda sin repetir tema.
   * A diferencia de la primera, el enunciado va como texto (sin PDF subido manualmente): se
   * genera entero desde `buildJsDomCrudQuestions`.
   */
  private async seedExamTemplateJsDomCrudV2(admin: User) {
    const versions = JS_DOM_CRUD_V2_TEMAS.map((tema, index) => ({
      theme_name: tema,
      order_index: index,
      questions: buildJsDomCrudQuestions(tema),
    }));

    await this.seedFixedExamTemplate(
      admin,
      'JavaScript — DOM, Ciclos y CRUD (Variante 2)',
      'Segunda tanda de 5 variantes temáticas del examen de JavaScript con 3 ejercicios (manipulación del DOM con condicionales y ciclos, tabla dinámica sobre un arreglo de objetos, y CRUD completo en memoria). El CRUD trae resuelta la función que renderiza la lista; el alumno escribe crear, editar y eliminar.',
      'js-dom-crud',
      versions,
    );
  }

  /**
   * Tercera tanda de variantes del examen de JavaScript, con cinco temas que no se repiten con
   * las dos anteriores. Mismo andamiaje y mismas tres consignas; el enunciado va como PDF dentro
   * del proyecto, igual que en la primera tanda.
   */
  private async seedExamTemplateJsDomCrudV3(admin: User) {
    const pdfs: Record<string, [string, string]> = {
      'Puerto Marítimo': ['/uploads/playground-statements/3ebc6d3a-dfe1-4c9c-b24f-445eeffe5f97.pdf', 'examen-js-puerto-maritimo.pdf'],
      'Granja Solar': ['/uploads/playground-statements/61003e6d-1d75-42d8-ba34-018f322739ab.pdf', 'examen-js-granja-solar.pdf'],
      'Editorial': ['/uploads/playground-statements/b6c65b0a-1a35-4f43-8c9f-32f90440360b.pdf', 'examen-js-editorial.pdf'],
      'Orquesta Sinfónica': ['/uploads/playground-statements/2fad7fd9-49ae-451f-b8c2-a648c0f5e9fa.pdf', 'examen-js-orquesta-sinfonica.pdf'],
      'Centro de Reciclaje': ['/uploads/playground-statements/10066da8-e8c2-4ac4-8034-fa0f31c4aff5.pdf', 'examen-js-centro-de-reciclaje.pdf'],
    };

    const versions = JS_DOM_CRUD_V3_TEMAS.map((tema, index) => ({
      theme_name: tema,
      order_index: index,
      questions: buildJsDomCrudQuestions(tema),
      statement_type: 'pdf' as const,
      statement_pdf_url: pdfs[tema][0],
      statement_pdf_original_name: pdfs[tema][1],
    }));

    await this.seedFixedExamTemplate(
      admin,
      'JavaScript — DOM, Ciclos y CRUD (Variante 3)',
      'Tercera tanda de 5 variantes temáticas del examen de JavaScript con 3 ejercicios (CRUD completo en memoria, manipulación del DOM con condicionales y ciclos, y tabla dinámica sobre un arreglo de objetos). Cada variante trae su enunciado en PDF dentro del proyecto.',
      'js-dom-crud',
      versions,
    );
  }

  /** Cuarta tanda de variantes del examen de JavaScript, con cinco temas que no se repiten con
   *  las anteriores. Mismo andamiaje y mismas tres consignas; el enunciado va como PDF dentro
   *  del proyecto. Plantilla aparte y no temas añadidos a una existente: `seedFixedExamTemplate`
   *  se salta por diseño cualquier plantilla ya sembrada. */
  private async seedExamTemplateJsDomCrudV4(admin: User) {
    const pdfs: Record<string, [string, string]> = {
      'Estación Meteorológica': ['/uploads/playground-statements/b61c02f6-6d84-4a9b-8fa0-6b55a2ad76c9.pdf', 'examen-js-estacion-meteorologica.pdf'],
      'Planta Embotelladora': ['/uploads/playground-statements/9ac1fd0b-0904-4ffe-be86-77682baae4ad.pdf', 'examen-js-planta-embotelladora.pdf'],
      'Archivo Histórico': ['/uploads/playground-statements/743d5cb9-f55f-4199-8532-a8a416eb9335.pdf', 'examen-js-archivo-historico.pdf'],
      'Observatorio Astronómico': ['/uploads/playground-statements/09865916-198a-45d8-8cc2-71bf4c103260.pdf', 'examen-js-observatorio-astronomico.pdf'],
      'Apiario': ['/uploads/playground-statements/5b0f6a9d-bd10-4770-b482-88b4493d228d.pdf', 'examen-js-apiario.pdf'],
    };

    const versions = JS_DOM_CRUD_V4_TEMAS.map((tema, index) => ({
      theme_name: tema,
      order_index: index,
      questions: buildJsDomCrudQuestions(tema),
      statement_type: 'pdf' as const,
      statement_pdf_url: pdfs[tema][0],
      statement_pdf_original_name: pdfs[tema][1],
    }));

    await this.seedFixedExamTemplate(
      admin,
      'JavaScript — DOM, Ciclos y CRUD (Variante 4)',
      'Cuarta tanda de 5 variantes temáticas del examen de JavaScript con 3 ejercicios (CRUD completo en memoria, manipulación del DOM con condicionales y ciclos, y tabla dinámica sobre un arreglo de objetos). Cada variante trae su enunciado en PDF dentro del proyecto.',
      'js-dom-crud',
      versions,
    );
  }

  private async seedExamTemplateFlutter(admin: User) {
    const templateName = 'Flutter, CRUD contra API';
    const description =
      'Examen de Flutter con 4 variantes temáticas: pantalla principal con menú + 3 botones — ' +
      'CRUD contra la API de práctica (7 pts) y 2 pantallas de cálculo (1.5 pts c/u) — más un ejemplo ' +
      'de referencia (ToDo) accesible desde el menú.';

    // Cada variante: Q1 CRUD contra la API de práctica (7 pts, pantalla propia) + Q2/Q3 (1.5 pts c/u),
    // cada una resuelta en su propia pantalla (accedida desde uno de los 3 botones de la pantalla
    // principal). El `theme_name` define el segmento de URL (`/practice-api/<slug>/<resource>`) y los
    // 7 campos propios de esa variante — ver `practice-variants.config.ts`. Endpoint y campos son
    // distintos por variante a propósito, para que no se pueda reusar el mismo proyecto entre
    // variantes sin cambios reales.
    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Ropa', order_index: 0,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de tienda de ropa contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el catálogo de una tienda de ropa. El recurso maneja los campos: prenda, talla, color, categoria, precio, stock y disponible. Debe permitir: (1) listar las prendas mostrando al menos prenda, categoria, precio y stock; (2) crear una prenda nueva desde un formulario con todos los campos; (3) editar una prenda existente; (4) eliminar una prenda. Usa las funciones ya provistas en ApiService (fetchItems, createItem, updateItem, deleteItem) y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Valor total del inventario',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), calcula y muestra el valor total del inventario: la suma de precio × stock de todas las prendas con disponible == true.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio de prendas disponibles',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra el precio promedio de las prendas con disponible == true.',
          },
        ],
      },
      {
        theme_name: 'Libros', order_index: 1,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de biblioteca contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el catálogo de una biblioteca. El recurso maneja los campos: titulo, autor, genero, precio, ejemplares, anioPublicacion y disponible. Debe permitir: (1) listar los libros mostrando al menos titulo, autor, precio y ejemplares; (2) crear un libro nuevo desde un formulario con todos los campos; (3) editar un libro existente; (4) eliminar un libro. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Libros agotados',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), cuenta cuántos libros tienen ejemplares igual a 0 ("agotados") y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio del catálogo',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra el precio promedio de todos los libros del catálogo.',
          },
        ],
      },
      {
        theme_name: 'Farmacia', order_index: 2,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de farmacia contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el inventario de una farmacia. El recurso maneja los campos: medicamento, presentacion, laboratorio, precio, existencias, requiereReceta y fechaVencimiento. Debe permitir: (1) listar los medicamentos mostrando al menos medicamento, presentacion, precio y existencias; (2) crear un medicamento nuevo desde un formulario con todos los campos; (3) editar un medicamento existente; (4) eliminar un medicamento. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Medicamentos con stock bajo',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), cuenta cuántos medicamentos tienen existencias menores a 5 unidades y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Total con descuento por volumen',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra la suma de los precios aplicando un 10% de descuento a los medicamentos cuyas existencias sean mayores a 20 unidades (el resto sin descuento).',
          },
        ],
      },
      {
        theme_name: 'Tareas', order_index: 3,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de lista de tareas contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar una lista de tareas. El recurso maneja los campos: tarea, materia, prioridad, progreso, fechaLimite, responsable y completada. Debe permitir: (1) listar las tareas mostrando al menos tarea, materia, prioridad y progreso; (2) crear una tarea nueva desde un formulario con todos los campos; (3) editar una tarea existente; (4) eliminar una tarea. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Contador de pendientes y completadas',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), cuenta cuántas tareas están completadas (`completada == true`) y cuántas están pendientes (`completada == false`), y muestra ambos totales.',
          },
          {
            order: 3, points: 1.5, title: 'Progreso promedio',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra el progreso promedio (campo progreso) de todas las tareas.',
          },
        ],
      },
    ];

    // Upsert: si el template ya existe (deploys previos), actualiza su descripción/idioma y las
    // preguntas de cada variante en el lugar (conservando los IDs), en vez de saltarse el seed —
    // así los cambios de contenido llegan a producción sin necesidad de editar manualmente desde el
    // Admin.
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'flutter',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'flutter';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateFlutterSingle(admin: User) {
    const templateName = 'Flutter, CRUD contra API (Ejercicio único)';
    const description =
      'Examen de Flutter de una sola variante (Papelería), partiendo del ejemplo de referencia ToDo ' +
      '(ver ENUNCIADO.md): CRUD completo contra la API de práctica (7 pts) y 2 pantallas de cálculo ' +
      '(1.5 pts c/u).';

    // Una sola variante (Papelería). El `theme_name` define el segmento de URL
    // (`/practice-api/<slug>/<resource>`) y los 7 campos propios — ver `practice-variants.config.ts`
    // (clave `papeleria`). Mismo patrón de 3 preguntas (CRUD 7 pts + 2 cálculos 1.5 pts c/u = 10 pts)
    // que las variantes de `seedExamTemplateFlutter`.
    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Papelería',
      order_index: 0,
      questions: [
        {
          order: 1, points: 7, title: 'CRUD de papelería contra la API',
          statement: 'Construye el CRUD (duplicando/adaptando el ejemplo de referencia ToDo, ver ENUNCIADO.md) para gestionar el inventario de una papelería, consumiendo la API de práctica de tu variante. El recurso maneja los campos: producto, marca, categoria, precio, stock, codigo y disponible. Debe permitir: (1) listar los productos mostrando al menos producto, categoria, precio y stock; (2) crear un producto nuevo desde un formulario con todos los campos; (3) editar un producto existente; (4) eliminar un producto. Actualiza la lista en pantalla después de cada operación.',
        },
        {
          order: 2, points: 1.5, title: 'Valor total del inventario',
          statement: 'En tu propia pantalla de cálculo (duplicando/adaptando `todo_stat1_screen.dart`, ver ENUNCIADO.md), calcula y muestra el valor total del inventario: la suma de precio × stock de todos los productos con disponible == true.',
        },
        {
          order: 3, points: 1.5, title: 'Precio promedio de productos disponibles',
          statement: 'En tu propia pantalla de cálculo (duplicando/adaptando `todo_stat2_screen.dart`, ver ENUNCIADO.md), calcula y muestra el precio promedio de los productos con disponible == true.',
        },
      ],
    };

    // Upsert: mismo criterio que seedExamTemplateFlutter (conserva IDs si el template ya existe).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'flutter',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'flutter';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen con variantes temáticas (Flutter, CRUD + pantallas de lógica, API real) ──
  // Mismo generador (`buildFlutterExamFiles`) y mismo paradigma que `seedExamTemplateFlutter`
  // (pantalla principal con menú + 3 botones, referencia ToDo, CRUD contra la API de práctica),
  // pero con el MISMO conjunto de variantes que el examen "React — CRUD y Tests con Vitest (API
  // real)" (Ropa/Libros/Farmacia/Nómina + Papelería en el ejercicio único), para poder asignarlas
  // en paralelo a un mismo grupo sin repetir variante entre React y Flutter.
  private async seedExamTemplateFlutterRealApi(admin: User) {
    const templateName = 'Flutter — CRUD y pantallas de lógica (API real)';
    const description =
      'Examen de Flutter con 4 variantes temáticas (mismas que "React — CRUD y Tests con Vitest ' +
      '(API real)"): pantalla principal con menú + 3 botones — CRUD contra la API de práctica ' +
      '(7 pts) y 2 pantallas de cálculo (1.5 pts c/u) — más un ejemplo de referencia (ToDo) ' +
      'accesible desde el menú.';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Ropa', order_index: 0,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de tienda de ropa contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el catálogo de una tienda de ropa. El recurso maneja los campos: prenda, talla, color, categoria, precio, stock y disponible. Debe permitir: (1) listar las prendas mostrando al menos prenda, categoria, precio y stock; (2) crear una prenda nueva desde un formulario con todos los campos; (3) editar una prenda existente; (4) eliminar una prenda. Usa las funciones ya provistas en ApiService (fetchItems, createItem, updateItem, deleteItem) y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Valor total del inventario',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), calcula y muestra el valor total del inventario: la suma de precio × stock de todas las prendas con disponible == true.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio de prendas disponibles',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra el precio promedio de las prendas con disponible == true.',
          },
        ],
      },
      {
        theme_name: 'Libros', order_index: 1,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de biblioteca contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el catálogo de una biblioteca. El recurso maneja los campos: titulo, autor, genero, precio, ejemplares, anioPublicacion y disponible. Debe permitir: (1) listar los libros mostrando al menos titulo, autor, precio y ejemplares; (2) crear un libro nuevo desde un formulario con todos los campos; (3) editar un libro existente; (4) eliminar un libro. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Libros agotados',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), cuenta cuántos libros tienen ejemplares igual a 0 ("agotados") y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio del catálogo',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra el precio promedio de todos los libros del catálogo.',
          },
        ],
      },
      {
        theme_name: 'Farmacia', order_index: 2,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de farmacia contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar el inventario de una farmacia. El recurso maneja los campos: medicamento, presentacion, laboratorio, precio, existencias, requiereReceta y fechaVencimiento. Debe permitir: (1) listar los medicamentos mostrando al menos medicamento, presentacion, precio y existencias; (2) crear un medicamento nuevo desde un formulario con todos los campos; (3) editar un medicamento existente; (4) eliminar un medicamento. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Medicamentos con stock bajo',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), cuenta cuántos medicamentos tienen existencias menores a 5 unidades y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Total con descuento por volumen',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra la suma de los precios aplicando un 10% de descuento a los medicamentos cuyas existencias sean mayores a 20 unidades (el resto sin descuento).',
          },
        ],
      },
      {
        theme_name: 'Nómina', order_index: 3,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de nómina de empleados contra la API',
            statement: 'Construye la pantalla de CRUD (accedida desde el primer botón de la pantalla principal) que consuma la API de práctica (ver ENUNCIADO.md/lib/services/api_service.dart) para gestionar la nómina de empleados de una empresa. El recurso maneja los campos: nombre, cargo, departamento, salarioBase, antiguedad, codigoEmpleado y activo. Debe permitir: (1) listar los empleados mostrando al menos nombre, cargo, departamento y salarioBase; (2) crear un empleado nuevo desde un formulario con todos los campos; (3) editar un empleado existente; (4) eliminar un empleado. Usa las funciones ya provistas en ApiService y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Nómina total mensual',
            statement: 'En la pantalla propia de la Pregunta 2 (accedida desde el segundo botón de la pantalla principal), calcula y muestra la suma de salarioBase de todos los empleados con activo == true (la nómina total mensual).',
          },
          {
            order: 3, points: 1.5, title: 'Antigüedad promedio',
            statement: 'En la pantalla propia de la Pregunta 3 (accedida desde el tercer botón de la pantalla principal), calcula y muestra la antigüedad promedio (campo antiguedad) de los empleados con activo == true.',
          },
        ],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'flutter',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'flutter';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateFlutterRealApiSingle(admin: User) {
    const templateName = 'Flutter — CRUD y pantallas de lógica (API real) (Ejercicio único)';
    const description =
      'Examen de Flutter de una sola variante (Papelería), partiendo del ejemplo de referencia ToDo ' +
      '(ver ENUNCIADO.md): CRUD completo contra la API de práctica (7 pts) y 2 pantallas de cálculo ' +
      '(1.5 pts c/u).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Papelería',
      order_index: 0,
      questions: [
        {
          order: 1, points: 7, title: 'CRUD de papelería contra la API',
          statement: 'Construye el CRUD (duplicando/adaptando el ejemplo de referencia ToDo, ver ENUNCIADO.md) para gestionar el inventario de una papelería, consumiendo la API de práctica de tu variante. El recurso maneja los campos: producto, marca, categoria, precio, stock, codigo y disponible. Debe permitir: (1) listar los productos mostrando al menos producto, categoria, precio y stock; (2) crear un producto nuevo desde un formulario con todos los campos; (3) editar un producto existente; (4) eliminar un producto. Actualiza la lista en pantalla después de cada operación.',
        },
        {
          order: 2, points: 1.5, title: 'Valor total del inventario',
          statement: 'En tu propia pantalla de cálculo (duplicando/adaptando `todo_stat1_screen.dart`, ver ENUNCIADO.md), calcula y muestra el valor total del inventario: la suma de precio × stock de todos los productos con disponible == true.',
        },
        {
          order: 3, points: 1.5, title: 'Precio promedio de productos disponibles',
          statement: 'En tu propia pantalla de cálculo (duplicando/adaptando `todo_stat2_screen.dart`, ver ENUNCIADO.md), calcula y muestra el precio promedio de los productos con disponible == true.',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'flutter',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'flutter';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen con variantes temáticas (NestJS, CRUD + Jest) ──
  private async seedExamTemplateNestJS(admin: User) {
    const templateName = 'NestJS, CRUD y Tests con Jest';
    const description =
      'Examen de NestJS con 5 variantes temáticas. Cada proyecto trae un módulo CRUD de referencia ' +
      'YA RESUELTO (servicio + controlador + 2 archivos de test) y dos módulos más (Categorías y ' +
      'Movimientos) también YA IMPLEMENTADOS (servicio + controlador), cada uno con una regla de ' +
      'negocio y un endpoint adicionales que NO están en el módulo de referencia. El alumno no ' +
      'programa CRUD: su único trabajo es escribir los 4 archivos de test que faltan, cubriendo ' +
      'también esos casos adicionales (copiar los tests de referencia cambiando nombres de ' +
      'variables no alcanza para cubrirlos).';

    // Cada variante solo cambia el recurso/los campos del módulo de referencia (ver
    // `practice-variants.config.ts`, mismas claves que usa el examen de Flutter). Los módulos
    // "Categorías" y "Movimientos" (ya implementados, con su regla/endpoint extra cada uno)
    // son siempre los mismos — ver `buildNestExamFiles` en `playground.service.ts`. Las
    // preguntas describen lo que se califica (también alimentan el rubric de `buildGradingPrompt`).
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de Categorías',
        statement: 'Escribe `categorias.service.spec.ts` (mínimo 6 tests: los 5 básicos —listar iniciales, crear, encontrar por id, `NotFoundException` con id inexistente, actualizar/eliminar— más el caso adicional: crear una categoría y luego intentar crear otra con el mismo `nombre` en otra combinación de mayúsculas/minúsculas, verificando que la segunda lanza `ConflictException`) y `categorias.controller.spec.ts` (mínimo 4 tests con `supertest`: los 3 básicos —`GET` lista 200, `POST` crea 201 con `id`, `GET /:id` inexistente 404— más el caso adicional: crear 2 o 3 categorías con nombres distintos, hacer `GET /categorias/buscar?nombre=...` y verificar que la respuesta solo incluye las que contienen ese texto, sin distinguir mayúsculas/minúsculas).',
      },
      {
        order: 2, points: 4, title: 'Tests de Movimientos',
        statement: 'Escribe `movimientos.service.spec.ts` (mínimo 6 tests: los 5 básicos —igual que en Categorías— más el caso adicional: intentar crear un movimiento con `cantidad` menor o igual a 0 y verificar que lanza `BadRequestException`) y `movimientos.controller.spec.ts` (mínimo 4 tests con `supertest`: los 3 básicos más el caso adicional: crear con `supertest` varios movimientos de entrada y de salida, hacer `GET /movimientos/resumen` y verificar que `totalEntradas`, `totalSalidas` y `balance` de la respuesta coinciden con lo esperado según los movimientos creados en el propio test).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de los casos adicionales (anti-copia)',
        statement: 'Categorías y Movimientos tienen cada uno una regla de negocio (`ConflictException` por nombre duplicado / `BadRequestException` por cantidad inválida) y un endpoint (`/categorias/buscar`, `/movimientos/resumen`) que NO existen en el módulo de referencia. Se evalúa que, además de los tests básicos, cada uno de los 4 archivos incluya el caso de prueba explícito para esa parte adicional (arrange/act/assert propio, no alcanza con copiar los tests del recurso de referencia cambiando nombres de variables).',
      },
    ];

    const versions: { theme_name: string; order_index: number }[] = [
      { theme_name: 'Ropa', order_index: 0 },
      { theme_name: 'Libros', order_index: 1 },
      { theme_name: 'Farmacia', order_index: 2 },
      { theme_name: 'Tareas', order_index: 3 },
      { theme_name: 'Papelería', order_index: 4 },
    ];

    // Upsert: mismo criterio que seedExamTemplateFlutter (conserva IDs si el template ya existe,
    // y refresca descripción/preguntas si cambian entre deploys).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'nestjs',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'nestjs';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        );
      }
    }
  }

  // ── Examen NestJS de una sola variante (Ejercicio único) ──
  private async seedExamTemplateNestJSSingle(admin: User) {
    // Mismo generador (`buildNestExamFiles`) y mismas `questions` que seedExamTemplateNestJS,
    // pero con una sola variante. Usa "Nómina" porque las otras 5 (Ropa/Libros/Farmacia/Tareas/
    // Papelería) ya están todas asignadas al template de 5 variantes — así ambos quedan con
    // variantes totalmente distintas entre sí (mismo criterio que React RealApi/Single).
    const templateName = 'NestJS, CRUD y Tests con Jest (Ejercicio único)';
    const description =
      'Examen de NestJS de una sola variante (Nómina): módulo CRUD de referencia YA RESUELTO ' +
      '(servicio + controlador + 2 archivos de test) y dos módulos más (Categorías y ' +
      'Movimientos) también YA IMPLEMENTADOS, cada uno con una regla de negocio y un endpoint ' +
      'adicionales que el alumno debe cubrir con sus propios tests.';

    // Mismas `questions` que seedExamTemplateNestJS — ver ese método para el detalle.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de Categorías',
        statement: 'Escribe `categorias.service.spec.ts` (mínimo 6 tests: los 5 básicos —listar iniciales, crear, encontrar por id, `NotFoundException` con id inexistente, actualizar/eliminar— más el caso adicional: crear una categoría y luego intentar crear otra con el mismo `nombre` en otra combinación de mayúsculas/minúsculas, verificando que la segunda lanza `ConflictException`) y `categorias.controller.spec.ts` (mínimo 4 tests con `supertest`: los 3 básicos —`GET` lista 200, `POST` crea 201 con `id`, `GET /:id` inexistente 404— más el caso adicional: crear 2 o 3 categorías con nombres distintos, hacer `GET /categorias/buscar?nombre=...` y verificar que la respuesta solo incluye las que contienen ese texto, sin distinguir mayúsculas/minúsculas).',
      },
      {
        order: 2, points: 4, title: 'Tests de Movimientos',
        statement: 'Escribe `movimientos.service.spec.ts` (mínimo 6 tests: los 5 básicos —igual que en Categorías— más el caso adicional: intentar crear un movimiento con `cantidad` menor o igual a 0 y verificar que lanza `BadRequestException`) y `movimientos.controller.spec.ts` (mínimo 4 tests con `supertest`: los 3 básicos más el caso adicional: crear con `supertest` varios movimientos de entrada y de salida, hacer `GET /movimientos/resumen` y verificar que `totalEntradas`, `totalSalidas` y `balance` de la respuesta coinciden con lo esperado según los movimientos creados en el propio test).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de los casos adicionales (anti-copia)',
        statement: 'Categorías y Movimientos tienen cada uno una regla de negocio (`ConflictException` por nombre duplicado / `BadRequestException` por cantidad inválida) y un endpoint (`/categorias/buscar`, `/movimientos/resumen`) que NO existen en el módulo de referencia. Se evalúa que, además de los tests básicos, cada uno de los 4 archivos incluya el caso de prueba explícito para esa parte adicional (arrange/act/assert propio, no alcanza con copiar los tests del recurso de referencia cambiando nombres de variables).',
      },
    ];

    const version: { theme_name: string; order_index: number } = { theme_name: 'Nómina', order_index: 0 };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'nestjs',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'nestjs';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
    }
  }

  // ── Examen con variantes temáticas (React, componentes + Vitest) ──
  private async seedExamTemplateReact(admin: User) {
    const templateName = 'React, componentes y Tests con Vitest';
    const description =
      'Examen de React + TypeScript con 4 variantes temáticas. Cada proyecto trae un componente y ' +
      'una página de referencia YA RESUELTOS que consultan la API real de la variante con `fetch` ' +
      '(junto con `Acordeon`, un componente genérico también resuelto — las 3 piezas traen su test ' +
      'como guía de estilo) y una 2da página de lista filtrada + un badge de estado + un contador de ' +
      'pasos, todos YA IMPLEMENTADOS, cada uno con un comportamiento (filtro + contador derivado, ' +
      'badge según estado, paso configurable) que NO está en la pieza de referencia. El alumno no ' +
      'programa esas piezas: su único trabajo es escribir los 3 archivos de test que faltan, ' +
      'cubriendo también esos comportamientos (copiar los tests de referencia cambiando nombres de ' +
      'variables no alcanza para cubrirlos).';

    // Cada variante solo cambia el recurso/los campos del componente+página de referencia (ver
    // `practice-variants.config.ts`, mismas claves que usan los exámenes de Flutter/NestJS). La
    // página de lista filtrada, el badge de estado y ContadorPasos (siempre implementados, sin
    // test excepto el trío de referencia Card/ListaPage/Acordeon) son siempre los mismos — ver
    // `buildReactExamFiles` en `playground.service.ts`. Las preguntas describen lo que se califica
    // (también alimentan el rubric de `buildGradingPrompt`).
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de página filtrada',
        statement: 'Escribe `<Recurso>ListaFiltradaPage.test.tsx` (mínimo 4 tests): mockeá `fetch` y verificá que se llama al endpoint correcto; que solo se listan (`data-testid="lista-filtrada-<recurso>"`) los registros con el campo booleano de la variante en `true`; que el contador (`data-testid="<recurso>-filtrados-count"`) muestra la cantidad correcta de resultados filtrados; y que si ningún registro cumple la condición la lista queda vacía y el contador muestra 0.',
      },
      {
        order: 2, points: 4, title: 'Tests de componentes (Badge y ContadorPasos)',
        statement: 'Escribe `<Recurso>Badge.test.tsx` (mínimo 3 tests: con un item con el campo booleano en `true` el badge —`data-testid="<recurso>-badge"`— muestra el texto correspondiente a "Sí"; con el campo en `false` muestra "No"; y el badge cambia de clase CSS según el estado —`badge-on` / `badge-off`—) y `ContadorPasos.test.tsx` (mínimo 3 tests: valor inicial en 0; el botón `aria-label="Sumar paso"` incrementa el valor mostrado en `data-testid="valor-pasos"` según el `paso` configurado —no siempre +1—; el botón `aria-label="Restar paso"` no baja el valor de 0 y se deshabilita en 0).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'La página `<Recurso>ListaFiltradaPage`, el componente `<Recurso>Badge` y `ContadorPasos` tienen cada uno un comportamiento (filtro + contador derivado, badge de estado según el campo booleano, paso configurable no siempre +1) que NO existe en la página/componente de referencia: los tests que solo copian los del recurso de referencia cambiando nombres no los cubren y pierden estos puntos. Se evalúa que los 3 archivos de test incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    const versions: { theme_name: string; order_index: number }[] = [
      { theme_name: 'Ropa', order_index: 0 },
      { theme_name: 'Libros', order_index: 1 },
      { theme_name: 'Farmacia', order_index: 2 },
      { theme_name: 'Tareas', order_index: 3 },
    ];

    // Upsert: mismo criterio que seedExamTemplateFlutter (conserva IDs si el template ya existe,
    // y refresca descripción/preguntas si cambian entre deploys).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactSingle(admin: User) {
    const templateName = 'React, componentes y Tests con Vitest (Ejercicio único)';
    const description =
      'Examen de React + TypeScript de una sola variante (Papelería): componente y página de ' +
      'referencia YA RESUELTOS que consultan la API real de la variante con `fetch` (junto con ' +
      '`Acordeon`, con su test como guía de estilo) y una 2da página de lista filtrada + un badge de ' +
      'estado + un contador de pasos, todos YA IMPLEMENTADOS, cada uno con un comportamiento ' +
      'adicional que el alumno debe cubrir con sus propios tests.';

    // Una sola variante (Papelería). Mismas `questions` que `seedExamTemplateReact` — ver ese
    // método para el detalle de lo que se evalúa en cada una.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de página filtrada',
        statement: 'Escribe `<Recurso>ListaFiltradaPage.test.tsx` (mínimo 4 tests): mockeá `fetch` y verificá que se llama al endpoint correcto; que solo se listan (`data-testid="lista-filtrada-<recurso>"`) los registros con el campo booleano de la variante en `true`; que el contador (`data-testid="<recurso>-filtrados-count"`) muestra la cantidad correcta de resultados filtrados; y que si ningún registro cumple la condición la lista queda vacía y el contador muestra 0.',
      },
      {
        order: 2, points: 4, title: 'Tests de componentes (Badge y ContadorPasos)',
        statement: 'Escribe `<Recurso>Badge.test.tsx` (mínimo 3 tests: con un item con el campo booleano en `true` el badge —`data-testid="<recurso>-badge"`— muestra el texto correspondiente a "Sí"; con el campo en `false` muestra "No"; y el badge cambia de clase CSS según el estado —`badge-on` / `badge-off`—) y `ContadorPasos.test.tsx` (mínimo 3 tests: valor inicial en 0; el botón `aria-label="Sumar paso"` incrementa el valor mostrado en `data-testid="valor-pasos"` según el `paso` configurado —no siempre +1—; el botón `aria-label="Restar paso"` no baja el valor de 0 y se deshabilita en 0).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'La página `<Recurso>ListaFiltradaPage`, el componente `<Recurso>Badge` y `ContadorPasos` tienen cada uno un comportamiento (filtro + contador derivado, badge de estado según el campo booleano, paso configurable no siempre +1) que NO existe en la página/componente de referencia: los tests que solo copian los del recurso de referencia cambiando nombres no los cubren y pierden estos puntos. Se evalúa que los 3 archivos de test incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    const version: { theme_name: string; order_index: number } = { theme_name: 'Papelería', order_index: 0 };

    // Upsert: mismo criterio que seedExamTemplateFlutterSingle (conserva IDs si el template ya existe).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
    }
  }

  private async seedExamTemplateReactNative(admin: User) {
    const templateName = 'React Native — CRUD y pantallas de lógica (Expo Snack)';
    const description =
      'Examen de React Native (previsualizado con Expo Snack, un solo archivo `App.tsx`) con 4 ' +
      'variantes temáticas. El proyecto trae una app "Tareas" de referencia YA RESUELTA (CRUD ' +
      'completo + 2 pantallas de cálculo) contra una API distinta a la asignada. El alumno debe ' +
      'duplicar y adaptar ese mismo patrón en 3 pantallas propias (CRUD contra su API asignada + ' +
      '2 pantallas de cálculo). No hay tests automáticos: la corrección es manual (código + preview).';

    const questions: ExamQuestion[] = [
      {
        order: 1, points: 6, title: 'CRUD contra tu API asignada',
        statement: 'Completá la pantalla `Mi<Recurso>Screen` (en `App.tsx`, el nombre exacto de la función depende de tu recurso, p.ej. `MiPrendaScreen`) para que liste, cree, edite y elimine registros contra el endpoint de tu variante, con los campos indicados en el ENUNCIADO. Debe seguir el mismo patrón (fetch → estado → render) que `ReferenciaScreen`, adaptado a los campos de tu recurso.',
      },
      {
        order: 2, points: 2, title: 'Pantalla de cálculo 1',
        statement: 'Completá `Pregunta2Screen` con una pantalla de cálculo propia sobre los registros de tu API (siguiendo el patrón de `ReferenciaPromedioScreen`), calculando lo que pida el enunciado específico de tu variante (no repitas el mismo cálculo del ejemplo de referencia).',
      },
      {
        order: 3, points: 2, title: 'Pantalla de cálculo 2',
        statement: 'Completá `Pregunta3Screen` con una segunda pantalla de lógica propia (siguiendo el patrón de `ReferenciaBusquedaScreen`), distinta de la anterior y del ejemplo de referencia.',
      },
    ];

    // Nota: no se usa la variante "Tareas" — es la que sirve de base/referencia (app ToDo)
    // dentro del propio examen, así que asignarla también como variante del alumno generaría
    // confusión (coincidiría con lo que ya viene resuelto de ejemplo).
    const versions: { theme_name: string; order_index: number }[] = [
      { theme_name: 'Ropa', order_index: 0 },
      { theme_name: 'Libros', order_index: 1 },
      { theme_name: 'Farmacia', order_index: 2 },
      { theme_name: 'Papelería', order_index: 3 },
    ];

    // Upsert: mismo criterio que seedExamTemplateReact (conserva IDs si el template ya existe,
    // y refresca descripción/preguntas si cambian entre deploys).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-native',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react-native';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactNativeSingle(admin: User) {
    // Variante única (Papelería) — la misma que usan los "Ejercicio único" de Flutter/React.
    const templateName = 'React Native — CRUD y pantallas de lógica (Expo Snack) (Ejercicio único)';
    const description =
      'Examen de React Native (previsualizado con Expo Snack, un solo archivo `App.tsx`) de una ' +
      'sola variante (Papelería). El proyecto trae una app "Tareas" de referencia YA RESUELTA ' +
      '(CRUD completo + 2 pantallas de cálculo) contra una API distinta a la asignada. El alumno ' +
      'debe duplicar y adaptar ese mismo patrón en 3 pantallas propias (CRUD contra su API ' +
      'asignada + 2 pantallas de cálculo). No hay tests automáticos: la corrección es manual ' +
      '(código + preview).';

    // Mismas `questions` que seedExamTemplateReactNative — ver ese método para el detalle de lo
    // que se evalúa en cada una.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 6, title: 'CRUD contra tu API asignada',
        statement: 'Completá la pantalla `Mi<Recurso>Screen` (en `App.tsx`, el nombre exacto de la función depende de tu recurso, p.ej. `MiPrendaScreen`) para que liste, cree, edite y elimine registros contra el endpoint de tu variante, con los campos indicados en el ENUNCIADO. Debe seguir el mismo patrón (fetch → estado → render) que `ReferenciaScreen`, adaptado a los campos de tu recurso.',
      },
      {
        order: 2, points: 2, title: 'Pantalla de cálculo 1',
        statement: 'Completá `Pregunta2Screen` con una pantalla de cálculo propia sobre los registros de tu API (siguiendo el patrón de `ReferenciaPromedioScreen`), calculando lo que pida el enunciado específico de tu variante (no repitas el mismo cálculo del ejemplo de referencia).',
      },
      {
        order: 3, points: 2, title: 'Pantalla de cálculo 2',
        statement: 'Completá `Pregunta3Screen` con una segunda pantalla de lógica propia (siguiendo el patrón de `ReferenciaBusquedaScreen`), distinta de la anterior y del ejemplo de referencia.',
      },
    ];

    const version: { theme_name: string; order_index: number } = { theme_name: 'Papelería', order_index: 0 };

    // Upsert: mismo criterio que seedExamTemplateReactSingle (conserva IDs si el template ya existe).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-native',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-native';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
    }
  }

  // ── Examen HTML/CSS/JS — manipulación del DOM (API real, con reglas de negocio) ──
  private async seedExamTemplateDom(admin: User) {
    const templateName = 'HTML/CSS/JS, manipulación del DOM (API real)';
    const description =
      'Examen de HTML/CSS/JS puro (sin frameworks) con 2 variantes temáticas (Vehículos, ' +
      'Restaurante). El proyecto trae un ejemplo de referencia ("Notas") YA RESUELTO pero ' +
      'deliberadamente simple (listar/crear/eliminar, sin edición ni búsqueda) contra otra API ' +
      'distinta a la asignada. El alumno debe duplicar y adaptar ese mismo patrón en `src/mi-crud.js` ' +
      '(CRUD completo contra su API asignada, 6 pts) y 2 cálculos propios (`src/calculo1.js`/' +
      '`src/calculo2.js`, 2 pts c/u), manejando además el error de la regla de negocio específica ' +
      'de su variante. No hay tests automáticos: la corrección es manual (código + preview del DOM).';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Vehículos', order_index: 0,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de vehículos contra la API',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar un lote de vehículos: marca, modelo, anio, precio, kilometraje, placa y disponible. Debe listar, crear, editar y eliminar contra la API de tu variante, refrescando la tabla después de cada operación. La API rechaza con error 409 la creación/edición de un vehículo con una `placa` ya usada por otro registro: tu UI debe mostrarle ese mensaje de error al usuario (por ejemplo con un `alert` o un `<div>` de error) en vez de fallar silenciosamente.',
          },
          {
            order: 2, points: 2, title: 'Vehículos disponibles y precio promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre los vehículos con `disponible == true`: la cantidad total y el precio promedio.',
          },
          {
            order: 3, points: 2, title: 'Vehículo más caro y más barato',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para encontrar, entre los vehículos con `disponible == true`, cuál es el más caro y cuál el más barato, mostrando marca, modelo y precio de cada uno.',
          },
        ],
      },
      {
        theme_name: 'Restaurante', order_index: 1,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de platos de restaurante contra la API',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el menú de un restaurante: plato, categoria, precio, tiempoPreparacion, ingredientePrincipal, destacado y disponible. Debe listar, crear, editar y eliminar contra la API de tu variante, refrescando la tabla después de cada operación. La API rechaza con error 400 el intento de eliminar un plato con `disponible == true`: tu UI debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente (debe marcarse primero como no disponible antes de poder eliminarlo).',
          },
          {
            order: 2, points: 2, title: 'Platos destacados y precio promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar: la cantidad de platos con `destacado == true` y el precio promedio de todo el menú.',
          },
          {
            order: 3, points: 2, title: 'Tiempo total de preparación de platos disponibles',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para calcular y mostrar la suma de `tiempoPreparacion` de todos los platos con `disponible == true`.',
          },
        ],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'html';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateDomSingle(admin: User) {
    const templateName = 'HTML/CSS/JS, manipulación del DOM (API real) (Ejercicio único)';
    const description =
      'Examen de HTML/CSS/JS puro (sin frameworks) de una sola variante (Mascotas). El proyecto ' +
      'trae un ejemplo de referencia ("Notas") YA RESUELTO pero deliberadamente simple (listar/' +
      'crear/eliminar, sin edición ni búsqueda) contra otra API distinta a la asignada. El alumno ' +
      'debe duplicar y adaptar ese mismo patrón en `src/mi-crud.js` (CRUD completo contra su API ' +
      'asignada, 6 pts) y 2 cálculos propios (`src/calculo1.js`/`src/calculo2.js`, 2 pts c/u), ' +
      'manejando además el error de la regla de negocio de su variante. No hay tests automáticos: ' +
      'la corrección es manual (código + preview del DOM).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Mascotas',
      order_index: 0,
      questions: [
        {
          order: 1, points: 6, title: 'CRUD de mascotas contra la API',
          statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar un registro de mascotas en adopción: nombre, especie, raza, edad, peso, codigo y disponible. Debe listar, crear, editar y eliminar contra la API de tu variante, refrescando la tabla después de cada operación. La API rechaza con error 409 la creación/edición de una mascota con un `codigo` ya usado por otro registro: tu UI debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente.',
        },
        {
          order: 2, points: 2, title: 'Mascotas disponibles y edad promedio',
          statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre las mascotas con `disponible == true`: la cantidad total y la edad promedio.',
        },
        {
          order: 3, points: 2, title: 'Peso total de mascotas no disponibles',
          statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para calcular y mostrar la suma de `peso` de todas las mascotas con `disponible == false`.',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'html';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen HTML/CSS/JS — manipulación del DOM (arreglo en memoria, SIN API) ──
  private async seedExamTemplateHtmlArray(admin: User) {
    const templateName = 'HTML/CSS/JS, manipulación del DOM (arreglo, sin API)';
    const description =
      'Examen de HTML/CSS/JS puro (sin frameworks) con 4 variantes temáticas (Ropa, Libros, ' +
      'Farmacia, Nómina), SIN conexión a ninguna API: todos los datos viven en arreglos de ' +
      'JavaScript en memoria. El proyecto trae un ejemplo de referencia ("Notas") YA RESUELTO ' +
      'pero deliberadamente simple (listar/crear/eliminar, sin edición ni búsqueda) sobre otro ' +
      'arreglo distinto al asignado. El alumno debe duplicar y adaptar ese mismo patrón en ' +
      '`src/mi-crud.js` (CRUD completo sobre el arreglo `misItems` de su variante, 6 pts) y 2 ' +
      'cálculos propios (`src/calculo1.js`/`src/calculo2.js`, 2 pts c/u), validando además la ' +
      'regla de negocio específica de su variante ANTES de modificar el arreglo. No hay tests ' +
      'automáticos: la corrección es manual (código + preview del DOM).';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Ropa', order_index: 0,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de prendas sobre un arreglo en memoria',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el arreglo `misItems` de prendas de ropa (ya cargado en memoria, SIN fetch): prenda, talla, color, categoria, precio, stock y disponible. Debe listar, crear, editar y eliminar sobre el arreglo, repintando la tabla después de cada operación. No se debe poder **eliminar** una prenda con `stock` mayor a 0: tu UI debe mostrarle ese mensaje de error al usuario (por ejemplo con un `alert`) y NO quitarla del arreglo.',
          },
          {
            order: 2, points: 2, title: 'Prendas disponibles y precio promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre las prendas con `disponible == true`: la cantidad total y el precio promedio.',
          },
          {
            order: 3, points: 2, title: 'Prenda con más y con menos stock',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para encontrar, entre las prendas con `disponible == true`, cuál tiene mayor `stock` y cuál menor `stock`, mostrando prenda, talla y stock de cada una.',
          },
        ],
      },
      {
        theme_name: 'Libros', order_index: 1,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de libros sobre un arreglo en memoria',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el arreglo `misItems` de libros (ya cargado en memoria, SIN fetch): titulo, autor, genero, precio, ejemplares, anioPublicacion y disponible. Debe listar, crear, editar y eliminar sobre el arreglo, repintando la tabla después de cada operación. No se debe poder **crear ni editar** un libro con un `titulo` que ya use otro registro del arreglo: tu UI debe mostrarle ese mensaje de error al usuario y NO modificar el arreglo.',
          },
          {
            order: 2, points: 2, title: 'Libros disponibles y precio promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre los libros con `disponible == true`: la cantidad total y el precio promedio.',
          },
          {
            order: 3, points: 2, title: 'Ejemplares totales de libros disponibles',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para calcular y mostrar la suma de `ejemplares` de todos los libros con `disponible == true`.',
          },
        ],
      },
      {
        theme_name: 'Farmacia', order_index: 2,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de medicamentos sobre un arreglo en memoria',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el arreglo `misItems` de medicamentos (ya cargado en memoria, SIN fetch): medicamento, presentacion, laboratorio, precio, existencias, requiereReceta y fechaVencimiento. Debe listar, crear, editar y eliminar sobre el arreglo, repintando la tabla después de cada operación. No se debe poder **eliminar** un medicamento con `existencias` mayor a 0: tu UI debe mostrarle ese mensaje de error al usuario y NO quitarlo del arreglo.',
          },
          {
            order: 2, points: 2, title: 'Medicamentos sin receta y precio promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre los medicamentos con `requiereReceta == false`: la cantidad total y el precio promedio.',
          },
          {
            order: 3, points: 2, title: 'Existencias totales de medicamentos con receta',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para calcular y mostrar la suma de `existencias` de todos los medicamentos con `requiereReceta == true`.',
          },
        ],
      },
      {
        theme_name: 'Nómina', order_index: 3,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de empleados sobre un arreglo en memoria',
            statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el arreglo `misItems` de empleados (ya cargado en memoria, SIN fetch): nombre, cargo, departamento, salarioBase, antiguedad, codigoEmpleado y activo. Debe listar, crear, editar y eliminar sobre el arreglo, repintando la tabla después de cada operación. No se debe poder **crear ni editar** un empleado con un `codigoEmpleado` que ya use otro registro del arreglo: tu UI debe mostrarle ese mensaje de error al usuario y NO modificar el arreglo.',
          },
          {
            order: 2, points: 2, title: 'Empleados activos y salario promedio',
            statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre los empleados con `activo == true`: la cantidad total y el `salarioBase` promedio.',
          },
          {
            order: 3, points: 2, title: 'Empleado con mayor y con menor antigüedad',
            statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para encontrar, entre los empleados con `activo == true`, cuál tiene mayor `antiguedad` y cuál menor `antiguedad`, mostrando nombre, cargo y antiguedad de cada uno.',
          },
        ],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html-array',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'html-array';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateHtmlArraySingle(admin: User) {
    const templateName =
      'HTML/CSS/JS, manipulación del DOM (arreglo, sin API) (Ejercicio único)';
    const description =
      'Examen de HTML/CSS/JS puro (sin frameworks) de una sola variante (Papelería), SIN conexión ' +
      'a ninguna API: todos los datos viven en un arreglo de JavaScript en memoria. El proyecto ' +
      'trae un ejemplo de referencia ("Notas") YA RESUELTO pero deliberadamente simple (listar/' +
      'crear/eliminar, sin edición ni búsqueda) sobre otro arreglo distinto al asignado. El alumno ' +
      'debe duplicar y adaptar ese mismo patrón en `src/mi-crud.js` (CRUD completo sobre el arreglo ' +
      '`misItems` de su variante, 6 pts) y 2 cálculos propios (`src/calculo1.js`/`src/calculo2.js`, ' +
      '2 pts c/u), validando además la regla de negocio de su variante ANTES de modificar el ' +
      'arreglo. No hay tests automáticos: la corrección es manual (código + preview del DOM).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Papelería',
      order_index: 0,
      questions: [
        {
          order: 1, points: 6, title: 'CRUD de productos de papelería sobre un arreglo en memoria',
          statement: 'Completa las funciones `guardarMiItem`, `cargarEdicionMi` y `eliminarMiItem` en `src/mi-crud.js` (duplicando/adaptando el patrón ya resuelto en `src/referencia.js`) para gestionar el arreglo `misItems` de productos de papelería (ya cargado en memoria, SIN fetch): producto, marca, categoria, precio, stock, codigo y disponible. Debe listar, crear, editar y eliminar sobre el arreglo, repintando la tabla después de cada operación. No se debe poder **crear ni editar** un producto con un `codigo` que ya use otro registro del arreglo: tu UI debe mostrarle ese mensaje de error al usuario y NO modificar el arreglo.',
        },
        {
          order: 2, points: 2, title: 'Productos disponibles y precio promedio',
          statement: 'Completa `calcularPregunta2` en `src/calculo1.js` para calcular y mostrar, sobre los productos con `disponible == true`: la cantidad total y el precio promedio.',
        },
        {
          order: 3, points: 2, title: 'Stock total de productos disponibles',
          statement: 'Completa `calcularPregunta3` en `src/calculo2.js` para calcular y mostrar la suma de `stock` de todos los productos con `disponible == true`.',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html-array',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'html-array';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen HTML/CSS — Maquetación de diseño (sin JS, sin API, 5 variantes) ──
  private async seedExamTemplateHtmlDesign(admin: User) {
    const templateName =
      'HTML/CSS — Maquetación de diseño con imagen, lista, tabla y formulario (5 variantes)';
    const description =
      'Examen de HTML/CSS puro (sin JavaScript, sin frameworks, sin API) con 5 variantes temáticas ' +
      '(Panadería, Hotel, Floristería, Academia de Idiomas, Centro de Yoga). El proyecto arranca con ' +
      'un `index.html` y un `style.css` prácticamente en blanco: el alumno debe maquetar desde cero, ' +
      'con HTML y CSS propios, la página de inicio del negocio de su variante, incluyendo SIEMPRE una ' +
      'imagen (URL dada en el enunciado), una lista, una tabla y un formulario con el contenido ' +
      'específico que pide cada variante. No hay lógica de negocio ni tests automáticos: la ' +
      'corrección es 100% manual (estructura semántica + fidelidad al diseño pedido + CSS).';

    // El enunciado de cada variante se entrega como PDF (no texto): los 5 PDFs generados viven en
    // `uploads/playground-statements/` y se versionan en git junto con el código (igual que
    // cualquier otro asset estático del repo) para que el deploy los copie a la VPS.
    const versions: {
      theme_name: string;
      order_index: number;
      questions: ExamQuestion[];
      statement_type: 'pdf';
      statement_pdf_url: string;
      statement_pdf_original_name: string;
    }[] = [
      {
        theme_name: 'Panadería', order_index: 0,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/fc2eaeaf-105b-4b38-af26-6aaa7e7f81bc.pdf',
        statement_pdf_original_name: 'panaderia.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Panadería',
          statement:
            '### Diseño a replicar: Panadería "Pan y Miel"\n\n' +
            'Armá la página de inicio de la panadería **"Pan y Miel"**, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el nombre del negocio ("Pan y Miel") y un menú de navegación simple (enlaces `#inicio`, `#productos`, `#horario`, `#contacto`; no hace falta que funcionen).\n' +
            '2. **Imagen destacada:** usá esta foto como imagen principal (banner/hero) de la página:\n   `https://images.pexels.com/photos/36169944/pexels-photo-36169944.jpeg?auto=compress&cs=tinysrgb&w=1200`\n' +
            '3. **Lista** titulada "Productos destacados" con estos 5 ítems: Pan de masa madre, Croissants de mantequilla, Tarta de manzana, Galletas de avena, Pan integral.\n' +
            '4. **Tabla** titulada "Horario de atención" con columnas **Día / Apertura / Cierre** y estas 3 filas: Lunes a Viernes — 07:00 — 19:00; Sábado — 08:00 — 20:00; Domingo — 08:00 — 13:00.\n' +
            '5. **Formulario** titulado "Encargos especiales" con estos campos: Nombre completo (texto), Teléfono (texto), Producto a encargar (texto), Cantidad (número), Fecha de retiro (fecha), Comentario (área de texto), y un botón "Enviar encargo".\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'Hotel', order_index: 1,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/99ec48a0-c098-4dd6-aac0-3f8e72ec678e.pdf',
        statement_pdf_original_name: 'hotel.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Hotel',
          statement:
            '### Diseño a replicar: Hotel "Las Palmeras"\n\n' +
            'Armá la página de inicio del hotel **"Las Palmeras"**, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el nombre del hotel ("Hotel Las Palmeras") y un menú de navegación simple (enlaces `#inicio`, `#servicios`, `#habitaciones`, `#reservar`; no hace falta que funcionen).\n' +
            '2. **Imagen destacada:** usá esta foto como imagen principal (banner/hero) de la página:\n   `https://images.pexels.com/photos/35215413/pexels-photo-35215413.jpeg?auto=compress&cs=tinysrgb&w=1200`\n' +
            '3. **Lista** titulada "Servicios del hotel" con estos 5 ítems: Wifi gratuito en todas las habitaciones, Desayuno buffet incluido, Piscina climatizada, Gimnasio 24 horas, Estacionamiento privado.\n' +
            '4. **Tabla** titulada "Tipos de habitación" con columnas **Tipo / Capacidad / Precio por noche** y estas 3 filas: Individual — 1 persona — $45; Doble — 2 personas — $70; Suite — 4 personas — $120.\n' +
            '5. **Formulario** titulado "Reservar una habitación" con estos campos: Nombre completo (texto), Correo electrónico (email), Fecha de entrada (fecha), Fecha de salida (fecha), Número de huéspedes (número), Tipo de habitación (lista desplegable con las 3 opciones de la tabla), y un botón "Reservar".\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>` y el botón.',
        }],
      },
      {
        theme_name: 'Floristería', order_index: 2,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/a343ed42-623a-4f4b-9b95-f0cc914bd35b.pdf',
        statement_pdf_original_name: 'floristeria.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Floristería',
          statement:
            '### Diseño a replicar: Floristería "Flor y Jardín"\n\n' +
            'Armá la página de inicio de la floristería **"Flor y Jardín"**, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el nombre del negocio ("Flor y Jardín") y un menú de navegación simple (enlaces `#inicio`, `#arreglos`, `#precios`, `#pedido`; no hace falta que funcionen).\n' +
            '2. **Imagen destacada:** usá esta foto como imagen principal (banner/hero) de la página:\n   `https://images.pexels.com/photos/5414011/pexels-photo-5414011.jpeg?auto=compress&cs=tinysrgb&w=1200`\n' +
            '3. **Lista** titulada "Arreglos florales" con estos 5 ítems: Ramo de rosas rojas, Arreglo de girasoles, Centro de mesa primaveral, Canasta de flores mixtas, Corona para eventos.\n' +
            '4. **Tabla** titulada "Precios por tamaño" con columnas **Tamaño / Precio / Flores incluidas** y estas 3 filas: Pequeño — $15 — 6 flores; Mediano — $25 — 12 flores; Grande — $40 — 24 flores.\n' +
            '5. **Formulario** titulado "Pedido a domicilio" con estos campos: Nombre del remitente (texto), Dirección de entrega (texto), Arreglo deseado (lista desplegable con los 5 ítems de la lista), Mensaje para la tarjeta (área de texto), Fecha de entrega (fecha), y un botón "Enviar pedido".\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'Academia de Idiomas', order_index: 3,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/3bfdf91f-dce9-4898-b18d-3c2e3f17b90c.pdf',
        statement_pdf_original_name: 'academia-idiomas.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Academia de Idiomas',
          statement:
            '### Diseño a replicar: Academia "Global Idiomas"\n\n' +
            'Armá la página de inicio de la academia **"Global Idiomas"**, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el nombre de la academia ("Global Idiomas") y un menú de navegación simple (enlaces `#inicio`, `#idiomas`, `#horarios`, `#inscripcion`; no hace falta que funcionen).\n' +
            '2. **Imagen destacada:** usá esta foto como imagen principal (banner/hero) de la página:\n   `https://images.pexels.com/photos/29242202/pexels-photo-29242202.jpeg?auto=compress&cs=tinysrgb&w=1200`\n' +
            '3. **Lista** titulada "Idiomas que ofrecemos" con estos 5 ítems: Inglés, Francés, Alemán, Italiano, Portugués.\n' +
            '4. **Tabla** titulada "Niveles y horarios" con columnas **Nivel / Días / Horario** y estas 3 filas: Básico — Lunes y Miércoles — 18:00 a 19:30; Intermedio — Martes y Jueves — 18:00 a 19:30; Avanzado — Viernes — 16:00 a 19:00.\n' +
            '5. **Formulario** titulado "Inscripción" con estos campos: Nombre completo (texto), Correo electrónico (email), Idioma de interés (lista desplegable con los 5 idiomas), Nivel (lista desplegable: Básico/Intermedio/Avanzado), Horario preferido (texto), y un botón "Inscribirme".\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>` y el botón.',
        }],
      },
      {
        theme_name: 'Centro de Yoga', order_index: 4,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/90053206-afc8-4c38-b2a2-1b97d8385128.pdf',
        statement_pdf_original_name: 'centro-yoga.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Centro de Yoga',
          statement:
            '### Diseño a replicar: Centro de Yoga "Yoga Armonía"\n\n' +
            'Armá la página de inicio del centro **"Yoga Armonía"**, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el nombre del centro ("Yoga Armonía") y un menú de navegación simple (enlaces `#inicio`, `#clases`, `#horario`, `#prueba`; no hace falta que funcionen).\n' +
            '2. **Imagen destacada:** usá esta foto como imagen principal (banner/hero) de la página:\n   `https://images.pexels.com/photos/8436589/pexels-photo-8436589.jpeg?auto=compress&cs=tinysrgb&w=1200`\n' +
            '3. **Lista** titulada "Clases disponibles" con estos 5 ítems: Yoga para principiantes, Yoga restaurativo, Meditación guiada, Yoga en pareja, Yoga prenatal.\n' +
            '4. **Tabla** titulada "Horario semanal" con columnas **Clase / Día / Hora** y estas 3 filas: Yoga para principiantes — Lunes — 07:00; Yoga restaurativo — Miércoles — 18:00; Meditación guiada — Viernes — 07:30.\n' +
            '5. **Formulario** titulado "Clase de prueba gratuita" con estos campos: Nombre completo (texto), Correo electrónico (email), Clase de interés (lista desplegable con los 5 ítems de la lista), Nivel de experiencia (lista desplegable: Principiante/Intermedio/Avanzado), Día preferido (texto), y un botón "Reservar clase de prueba".\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>` y el botón.',
        }],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html-design',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
            statement_type: v.statement_type,
            statement_pdf_url: v.statement_pdf_url,
            statement_pdf_original_name: v.statement_pdf_original_name,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'html-design';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        existing.statement_type = v.statement_type;
        existing.statement_pdf_url = v.statement_pdf_url;
        existing.statement_pdf_original_name = v.statement_pdf_original_name;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
            statement_type: v.statement_type,
            statement_pdf_url: v.statement_pdf_url,
            statement_pdf_original_name: v.statement_pdf_original_name,
          }),
        );
      }
    }
  }

  // ── Examen HTML/CSS — Maquetación de diseño, variantes 2 (perfiles/landing educativos, PDF) ──
  private async seedExamTemplateHtmlDesignV2(admin: User) {
    const templateName =
      'HTML/CSS — Maquetación de diseño con imagen, lista, tabla y formulario (variantes 2)';
    const description =
      'Segunda tanda del examen de HTML/CSS puro (sin JavaScript, sin frameworks, sin API) con 5 ' +
      'variantes temáticas (Perfil Académico, IA — Soluciones Prácticas, Historia de los Automóviles, ' +
      'Simón Bolívar, Atahualpa). El proyecto arranca con un `index.html` y un `style.css` ' +
      'prácticamente en blanco: el alumno debe maquetar desde cero, con HTML y CSS propios, la página ' +
      'de su variante, respetando el contenido, la estructura y los colores (fondo y texto) del modelo ' +
      'que acompaña cada enunciado en PDF. No hay lógica de negocio ni tests automáticos: la ' +
      'corrección es 100% manual (estructura semántica + fidelidad al diseño pedido + CSS).';

    // Mismo patrón que `seedExamTemplateHtmlDesign`: el enunciado de cada variante es un PDF
    // (instrucciones + captura del modelo a replicar), copiado a mano a
    // `uploads/playground-statements/` y versionado en git junto con el código.
    const versions: {
      theme_name: string;
      order_index: number;
      questions: ExamQuestion[];
      statement_type: 'pdf';
      statement_pdf_url: string;
      statement_pdf_original_name: string;
    }[] = [
      {
        theme_name: 'Perfil Académico', order_index: 0,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/af87a14b-17fb-44f9-a442-5a62de1af680.pdf',
        statement_pdf_original_name: 'perfil-academico.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de perfil — Perfil Académico',
          statement:
            '### Diseño a replicar: Perfil Académico — Sofía Andrade\n\n' +
            'Armá una página de perfil académico de estudiante, con estos elementos obligatorios:\n\n' +
            '1. **Barra lateral:** un bloque con el nombre "Sofía Andrade", el rol ("Estudiante — Ing. de Software") y 3 etiquetas (IA aplicada, Desarrollo Web, Ciencia de Datos), además de las secciones "Contacto" (Email, Teléfono, Ciudad), "Idiomas" (Español — Nativo, Inglés — B2) y "Habilidades" (al menos 4 etiquetas, por ejemplo Python, JavaScript, HTML/CSS, Git).\n' +
            '2. **Imagen destacada:** usá esta foto como foto de perfil (avatar circular) en la barra lateral:\n   `https://francisco-higuera.netlify.app/profile.jpg`\n' +
            '3. **Lista numerada** titulada "Objetivos" con estos 3 ítems: Publicar proyecto IA open source, Certificación en seguridad web, Pasantía internacional.\n' +
            '4. **Tabla** titulada "Trayectoria académica" con columnas **Institución / Programa / Año** y estas 3 filas: Colegio Técnico Pichincha — Bachillerato en Informática — 2019–2022; Universidad Politécnica — Ingeniería en Software — 2023–Hoy; Curso en Línea — Introducción a Ciberseguridad — 2025.\n' +
            '5. **Formulario** titulado "Deja una reseña" con estos campos: Nombre (texto), Calificación (lista desplegable o selector de 1 a 5 estrellas), Comentario (área de texto), y un botón "Enviar reseña".\n' +
            '6. En el contenido principal agregá también "Acerca de mí" (párrafo breve) y "Proyectos" con al menos 2 proyectos (nombre + descripción corta).\n\n' +
            '**Estilo:** maquetá en dos columnas (barra lateral + contenido principal) con Flexbox y/o Grid, y usá los colores de fondo y de letras del modelo (PDF adjunto): barra lateral morada con texto blanco, fondo general claro y textos oscuros.\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'IA — Soluciones Prácticas', order_index: 1,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/19521ef7-6b17-4405-b0c1-074dd5e74ae1.pdf',
        statement_pdf_original_name: 'ia-soluciones.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — IA Soluciones Prácticas',
          statement:
            '### Diseño a replicar: IA — Soluciones Prácticas\n\n' +
            'Armá una landing page de servicios de Inteligencia Artificial para empresas, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el título "Inteligencia Artificial — Soluciones Prácticas" y la bajada "IA para automatizar, predecir y decidir mejor" + "Modelos listos para negocio • Datos confiables • Implementación rápida".\n' +
            '2. **Imagen destacada:** usá esta imagen junto al texto "¿Por qué IA ahora?":\n   `https://francisco-higuera.netlify.app/inteligencia.webp`\n' +
            '3. **Tabla** (cuadrícula de 3 columnas) con encabezados **Atención al Cliente / Operaciones / Producto** y 2 filas de contenido: (Chatbots y análisis de sentimiento | Detección de anomalías y mantenimiento | Recomendadores personalizados) y (Resumen automático de tickets | Pronóstico de demanda | Clasificación de imágenes y textos).\n' +
            '4. **Lista** titulada "Servicios de IA" con estos 4 ítems: Asistentes conversacionales (NLP), Modelos de clasificación y regresión (ML), Visión por computador (detección/segmentación), ETL — limpieza y gobierno de datos.\n' +
            '5. **Lista numerada** titulada "Beneficios Clave" con estos 4 ítems: Automatización de tareas repetitivas, Decisiones basadas en datos, Experiencias personalizadas, Reducción de costos y tiempos.\n' +
            '6. **Formulario** titulado "Deja tu Reseña" con estos campos: Nombre completo (texto), Calificación (lista desplegable o estrellas), Comentario (área de texto), y un botón "Enviar Reseña".\n\n' +
            '**Estilo:** usá Flexbox y/o Grid para el layout de tarjetas y columnas, y los colores del modelo (PDF adjunto): tonos verde/turquesa para encabezados y botones, fondo claro.\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'Historia de los Automóviles', order_index: 2,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/e8ebeca4-cd5f-4da2-a412-2332d5afcd27.pdf',
        statement_pdf_original_name: 'historia-automoviles.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Historia de los Automóviles',
          statement:
            '### Diseño a replicar: Historia de los Automóviles\n\n' +
            'Armá una página divulgativa sobre la historia del automóvil, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el título "Historia de los Automóviles" y la bajada "Del motor a vapor al coche eléctrico" + "Innovación, diseño y velocidad a través de más de 130 años".\n' +
            '2. **Imagen destacada:** usá esta foto junto al texto "Un viaje sobre ruedas":\n   `https://francisco-higuera.netlify.app/carro.jpeg`\n' +
            '3. **Tabla** titulada "Hitos" con columnas **Fecha / Hito / Descripción** y estas filas: 1769 — Vehículo a vapor — Primeros carros autopropulsados en Europa; 1886 — Patente del automóvil — Motor de combustión interna y chasis ligero; 1913 — Producción en cadena — La fabricación en serie populariza el automóvil; 1950–70 — Seguridad y diseño — Cinturón, carrocerías resistentes, aerodinámica; 1990–2000 — Electrónica — Inyección, catalizadores y normas ambientales; 2010–hoy — Híbridos y eléctricos — Baterías, conducción asistida, conectividad.\n' +
            '4. **Lista** titulada "Inventores y Marcas Clave" con estos 4 ítems: Primeras patentes y motores de combustión, Producción en masa y estandarización, Revolución del diseño y aerodinámica, Transición a la electrificación.\n' +
            '5. **Lista numerada** titulada "Curiosidades" con estos 4 ítems: El límite urbano fue 16 km/h en algunos lugares, Los cinturones de 3 puntos se popularizaron en los 60, Los primeros EV datan de fines del siglo XIX, Las actualizaciones OTA mejoran el auto sin ir al taller.\n' +
            '6. **Formulario** titulado "Comentarios y Sugerencias" con estos campos: Nombre (texto), Correo electrónico (email), Tipo de comentario (lista desplegable), Tu mensaje (área de texto), y un botón "Enviar Comentario".\n\n' +
            '**Estilo:** usá Flexbox y/o Grid para organizar las tablas y tarjetas, y los colores del modelo (PDF adjunto): tonos marrón/beige, fondo claro.\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'Simón Bolívar', order_index: 3,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/b9c3b2c5-b417-447b-9a77-5f3f405a99d5.pdf',
        statement_pdf_original_name: 'simon-bolivar.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Simón Bolívar',
          statement:
            '### Diseño a replicar: Simón Bolívar — Historia y Legado\n\n' +
            'Armá una página educativa sobre Simón Bolívar, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el título "Simón Bolívar — Historia y Legado" y la bajada "El Libertador de América • Independencia de varios países sudamericanos".\n' +
            '2. **Imagen destacada** (banner ancho), con el pie de foto "Imagen ilustrativa con fines educativos":\n   `https://francisco-higuera.netlify.app/bpolivar.jpg`\n' +
            '3. **Biografía breve** (párrafo) y una cita destacada (blockquote): "Un pueblo ignorante es instrumento ciego de su propia destrucción."\n' +
            '4. **Tabla** titulada "Línea del tiempo" con columnas **Año / Evento / Descripción** y estas 4 filas: 1810–12 — Inicio del movimiento — Primeras acciones hacia la independencia venezolana; 1819 — Campaña Libertadora — Cruce de los Andes y Batalla de Boyacá, nace la Gran Colombia; 1821–24 — Consolidación — Carabobo, Pichincha, Junín y Ayacucho; 1825 — República de Bolivia — Se crea Bolivia y se promulga su Constitución.\n' +
            '5. **Tabla** titulada "Aportes clave" con columnas **Campo / Contribución** y estas 3 filas: Político — Impulso a la integración regional y formas republicanas; Militar — Estrategias en altura y campañas simultáneas en varias regiones; Ideario — Libertad, educación cívica y fortalecimiento institucional.\n' +
            '6. **Formulario** titulado "Envía tu reseña" con estos campos: Nombre completo (texto), Correo electrónico (email), Calificación (lista desplegable), Tu reseña (área de texto), una casilla "Acepto que mi reseña sea utilizada con fines académicos" (checkbox), y un botón "Enviar reseña".\n\n' +
            '**Estilo:** usá Flexbox y/o Grid para organizar las tablas, y los colores del modelo (PDF adjunto): tonos azul marino/naranja, fondo claro.\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>`, `<input>`/`<select>`/`<textarea>` y el botón.',
        }],
      },
      {
        theme_name: 'Atahualpa', order_index: 4,
        statement_type: 'pdf',
        statement_pdf_url: '/uploads/playground-statements/e97ba3ee-2aad-4902-8b95-b7186cc42ae0.pdf',
        statement_pdf_original_name: 'atahualpa.pdf',
        questions: [{
          order: 1, points: 10, title: 'Maquetación de página de inicio — Atahualpa',
          statement:
            '### Diseño a replicar: Atahualpa — Último Sapa Inca\n\n' +
            'Armá una página educativa sobre Atahualpa, con estos elementos obligatorios:\n\n' +
            '1. **Encabezado:** un `<header>` con el título "Atahualpa — Último Sapa Inca" y la bajada "Historia y legado" + "Imperio Inca • Siglo XVI • Encuentro de dos mundos".\n' +
            '2. **Imagen destacada**, junto a una barra lateral con "Datos clave" (Título: Sapa Inca, Período: c. 1532, Capital: Cuzco, Idioma: Quechua) y "Contexto" (lista con: Guerra civil Huáscar–Atahualpa, Organización imperial avanzada, Contacto con conquistadores):\n   `https://francisco-higuera.netlify.app/atahualpa.webp`\n' +
            '3. **Biografía breve** (párrafo) y una sección "Legado cultural" con una **lista** de 3 ítems: Símbolo de resistencia y dignidad andina, Inspiración en la literatura e identidad nacional, Figura clave en la memoria del continente.\n' +
            '4. **Tabla** titulada "Momentos destacados" con columnas **Año / Evento / Descripción** y estas 3 filas: c. 1520s — Consolidación del poder — Fortalecimiento militar y expansión territorial; 1532 — Encuentro con Pizarro — Choque de culturas y declive del Tahuantinsuyo; Siglo XVI — Transición histórica — Inicio del dominio colonial en los Andes.\n' +
            '5. **Formulario** titulado "Preguntas sobre el contenido" con 5 campos de respuesta abierta (texto) para estas preguntas: ¿Cuál fue el título que ostentaba Atahualpa?, ¿En qué año aproximado ocurrió el encuentro con Pizarro?, ¿Qué idioma hablaba el Imperio Inca?, ¿Contra quién mantuvo Atahualpa una guerra civil?, ¿Qué representa Atahualpa en la memoria cultural andina?; y un botón "Enviar Respuestas".\n\n' +
            '**Estilo:** maquetá en dos columnas (barra lateral + contenido principal) con Flexbox y/o Grid, y usá los colores del modelo (PDF adjunto): tonos vino/rojo oscuro para encabezados, fondo claro.\n\n' +
            'El formulario no necesita enviar datos a ningún lado (no hay backend): alcanza con los `<label>` y los `<input>` de texto.',
        }],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'html-design',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
            statement_type: v.statement_type,
            statement_pdf_url: v.statement_pdf_url,
            statement_pdf_original_name: v.statement_pdf_original_name,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'html-design';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        existing.statement_type = v.statement_type;
        existing.statement_pdf_url = v.statement_pdf_url;
        existing.statement_pdf_original_name = v.statement_pdf_original_name;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
            statement_type: v.statement_type,
            statement_pdf_url: v.statement_pdf_url,
            statement_pdf_original_name: v.statement_pdf_original_name,
          }),
        );
      }
    }
  }

  // ── Examen React Native — CRUD con reglas de negocio (API real, variantes nuevas) ──
  private async seedExamTemplateReactNativeBusinessRules(admin: User) {
    // Reutiliza el generador ya existente `buildReactNativeExamFiles` (genérico sobre cualquier
    // variante de PRACTICE_VARIANTS) — solo se agregan variantes/preguntas nuevas, sin tocar código.
    const templateName = 'React Native, CRUD con reglas de negocio (API real)';
    const description =
      'Examen de React Native (proyecto organizado en `pages/`, `components/`, `api/` y `router/`) ' +
      'con 4 variantes temáticas (Vehículos, Restaurante, Papelería, Nómina), distintas de las de "React Native — CRUD ' +
      'y pantallas de lógica". El proyecto trae una app "Tareas" de referencia YA RESUELTA (CRUD ' +
      'completo + 2 páginas de cálculo) contra otra API distinta a la asignada. El alumno debe ' +
      'duplicar y adaptar ese mismo patrón en 3 páginas propias (CRUD contra su API asignada + ' +
      '2 páginas de cálculo con porcentajes/fórmulas), manejando además el error de la regla de ' +
      'negocio de su variante. No hay tests automáticos: la corrección es manual (código + preview).';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Vehículos', order_index: 0,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de vehículos contra tu API asignada',
            statement: 'Completá `src/api/autosApi.ts` y la página `Pregunta1.tsx` (renombrala a `MiAutos.tsx` / función `MiAutosPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine vehículos (marca, modelo, anio, precio, kilometraje, placa, disponible) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 409 la creación/edición de un vehículo con una `placa` ya usada por otro registro: tu página debe mostrarle ese mensaje de error al usuario (por ejemplo con un `Alert.alert` o un texto de error en pantalla) en vez de fallar silenciosamente.',
          },
          {
            order: 2, points: 2, title: 'Porcentaje de vehículos disponibles y su valor total',
            statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el porcentaje de vehículos con `disponible == true` respecto al total (redondeado a 1 decimal, fórmula: `disponibles / total * 100`) y la suma del `precio` de esos vehículos disponibles.',
          },
          {
            order: 3, points: 2, title: 'Descuento del 10% a vehículos por encima del precio promedio',
            statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular el `precio` promedio de todos los vehículos; luego, a los vehículos cuyo `precio` sea mayor a ese promedio, aplicarles un descuento del 10% (fórmula: `precioConDescuento = precio * 0.9`) y mostrar marca, modelo, precio original y precio con descuento de cada uno, además del ahorro total acumulado (suma de `precio - precioConDescuento` de todos esos vehículos).',
          },
        ],
      },
      {
        theme_name: 'Restaurante', order_index: 1,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de platos de restaurante contra tu API asignada',
            statement: 'Completá `src/api/platosApi.ts` y la página `Pregunta1.tsx` (renombrala a `MiPlatos.tsx` / función `MiPlatosPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine platos (plato, categoria, precio, tiempoPreparacion, ingredientePrincipal, destacado, disponible) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 400 el intento de eliminar un plato con `disponible == true` (debe marcarse primero como no disponible): tu página debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente.',
          },
          {
            order: 2, points: 2, title: 'Porcentaje de platos disponibles y su valor total',
            statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el porcentaje de platos con `disponible == true` respecto al total del menú (redondeado a 1 decimal, fórmula: `disponibles / total * 100`) y la suma del `precio` de esos platos disponibles.',
          },
          {
            order: 3, points: 2, title: 'Recargo del 15% a platos con mayor tiempo de preparación',
            statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular el `tiempoPreparacion` promedio de todos los platos; luego, a los platos cuyo `tiempoPreparacion` sea mayor a ese promedio (por ser más laboriosos), aplicarles un recargo del 15% sobre el `precio` (fórmula: `precioConRecargo = precio * 1.15`) y mostrar plato, precio original y precio con recargo de cada uno, además del total del recargo acumulado (suma de `precioConRecargo - precio` de todos esos platos).',
          },
        ],
      },
      {
        theme_name: 'Papelería', order_index: 2,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de productos de papelería contra tu API asignada',
            statement: 'Completá `src/api/productosApi.ts` y la página `Pregunta1.tsx` (renombrala a `MiProductos.tsx` / función `MiProductosPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine productos (producto, marca, categoria, precio, stock, codigo, disponible) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 409 la creación/edición de un producto con un `codigo` ya usado por otro registro: tu página debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente.',
          },
          {
            order: 2, points: 2, title: 'Porcentaje de productos disponibles y su stock total',
            statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el porcentaje de productos con `disponible == true` respecto al total (redondeado a 1 decimal, fórmula: `disponibles / total * 100`) y la suma del `stock` de esos productos disponibles.',
          },
          {
            order: 3, points: 2, title: 'Liquidación del 20% a productos con stock por encima del promedio',
            statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular el `stock` promedio de todos los productos; luego, a los productos cuyo `stock` sea mayor a ese promedio, aplicarles un descuento de liquidación del 20% (fórmula: `precioConDescuento = precio * 0.8`) y mostrar producto, precio original y precio con descuento de cada uno, además del ahorro total acumulado (suma de `precio - precioConDescuento` de todos esos productos).',
          },
        ],
      },
      {
        theme_name: 'Nómina', order_index: 3,
        questions: [
          {
            order: 1, points: 6, title: 'CRUD de empleados contra tu API asignada',
            statement: 'Completá `src/api/empleadosApi.ts` y la página `Pregunta1.tsx` (renombrala a `MiEmpleados.tsx` / función `MiEmpleadosPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine empleados (nombre, cargo, departamento, salarioBase, antiguedad, codigoEmpleado, activo) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 400 el intento de eliminar un empleado con `activo == true` (debe desactivarse primero): tu página debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente.',
          },
          {
            order: 2, points: 2, title: 'Porcentaje de empleados activos y su salario total',
            statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el porcentaje de empleados con `activo == true` respecto al total de la nómina (redondeado a 1 decimal, fórmula: `activos / total * 100`) y la suma del `salarioBase` de esos empleados activos.',
          },
          {
            order: 3, points: 2, title: 'Bono de antigüedad del 8% para empleados con mayor antigüedad',
            statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular la `antiguedad` promedio de todos los empleados; luego, a los empleados cuya `antiguedad` sea mayor a ese promedio, calcularles un bono de antigüedad aplicando la fórmula `bono = salarioBase * 0.08` (8% de su salario base), mostrando nombre, antigüedad y bono de cada uno, además de la suma total de bonos de todos esos empleados.',
          },
        ],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-native',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react-native';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactNativeBusinessRulesSingle(admin: User) {
    const templateName =
      'React Native, CRUD con reglas de negocio (API real) (Ejercicio único)';
    const description =
      'Examen de React Native (proyecto organizado en `pages/`, `components/`, `api/` y `router/`) ' +
      'de una sola variante (Mascotas). El proyecto trae una app "Tareas" de referencia YA RESUELTA ' +
      '(CRUD completo + 2 páginas de cálculo) contra otra API distinta a la asignada. El alumno debe ' +
      'duplicar y adaptar ese mismo patrón en 3 páginas propias (CRUD contra su API asignada + ' +
      '2 páginas de cálculo con porcentajes/fórmulas), manejando además el error de la regla de ' +
      'negocio de su variante. No hay tests automáticos: la corrección es manual (código + preview).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Mascotas',
      order_index: 0,
      questions: [
        {
          order: 1, points: 6, title: 'CRUD de mascotas contra tu API asignada',
          statement: 'Completá `src/api/mascotasApi.ts` y la página `Pregunta1.tsx` (renombrala a `MiMascotas.tsx` / función `MiMascotasPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine mascotas en adopción (nombre, especie, raza, edad, peso, codigo, disponible) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 409 la creación/edición de una mascota con un `codigo` ya usado por otro registro: tu página debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente.',
        },
        {
          order: 2, points: 2, title: 'Porcentaje de mascotas disponibles y su peso total',
          statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el porcentaje de mascotas con `disponible == true` respecto al total (redondeado a 1 decimal, fórmula: `disponibles / total * 100`) y la suma del `peso` de esas mascotas disponibles.',
        },
        {
          order: 3, points: 2, title: 'Dosis estimada de alimento por peso',
          statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular el `peso` promedio de todas las mascotas; luego, a las mascotas cuyo `peso` sea mayor a ese promedio, calcularles una "dosis estimada de alimento" aplicando la fórmula `dosis = peso * 0.05` (5% de su peso en kg), mostrando nombre, peso y dosis de cada una, además de la suma total de dosis de todas esas mascotas.',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-native',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-native';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen React Native — CRUD con reglas de negocio, variante única (Seguro Médico) ──
  private async seedExamTemplateReactNativeSeguroMedico(admin: User) {
    // Reutiliza el mismo generador genérico `buildReactNativeExamFiles` — solo se agrega la
    // variante `seguro-medico` (ver `practice-variants.config.ts`) y sus preguntas, sin tocar código.
    const templateName = 'React Native, CRUD con reglas de negocio — Seguro Médico (API real)';
    const description =
      'Examen de React Native (proyecto organizado en `pages/`, `components/`, `api/` y `router/`) ' +
      'de una sola variante (Seguro Médico). El proyecto trae una app "Tareas" de referencia YA ' +
      'RESUELTA (CRUD completo + 2 páginas de cálculo) contra otra API distinta a la asignada. El ' +
      'alumno debe duplicar y adaptar ese mismo patrón en 3 páginas propias (CRUD contra su API ' +
      'asignada + 2 páginas de cálculo), manejando además el error de la regla de negocio de la ' +
      'variante (número de póliza único). No hay tests automáticos: la corrección es manual (código + preview).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Seguro Médico',
      order_index: 0,
      questions: [
        {
          order: 1, points: 6, title: 'CRUD de pólizas de seguro médico contra tu API asignada',
          statement: 'Completá `src/api/polizasApi.ts` y la página `Pregunta1.tsx` (renombrala a `MisPolizas.tsx` / función `MisPolizasPage`, y actualizá el import + case en `AppRouter.tsx` y la etiqueta en `Menu.tsx`) para que liste, cree, edite y elimine pólizas de seguro médico (numeroPoliza, asegurado, tipoPlan, primaMensual, cobertura, fechaVencimiento, activa) contra el endpoint de tu variante, con el formulario y la lista separados en sus propios componentes dentro de `src/components/`, siguiendo el mismo patrón (fetch → estado → render) que `ReferenciaPage`. La API rechaza con error 409 la creación/edición de una póliza con un `numeroPoliza` ya usado por otro registro: tu página debe mostrarle ese mensaje de error al usuario (por ejemplo con un `Alert.alert` o un texto de error en pantalla) en vez de fallar silenciosamente.',
        },
        {
          order: 2, points: 2, title: 'Total recaudado por pólizas activas',
          statement: 'Completá `Pregunta2Page` (`src/pages/Pregunta2.tsx`, siguiendo el patrón de `ReferenciaPromedioPage`) para calcular y mostrar: el total mensual recaudado por pólizas con `activa == true` (suma de `primaMensual` de esas pólizas), el total anual proyectado (ese total mensual multiplicado por 12) y la cantidad de pólizas activas.',
        },
        {
          order: 3, points: 2, title: 'Recargo del 12% a pólizas con cobertura por encima del promedio',
          statement: 'Completá `Pregunta3Page` (`src/pages/Pregunta3.tsx`, siguiendo el patrón de `ReferenciaBusquedaPage`) para, primero, calcular la `cobertura` promedio de todas las pólizas; luego, a las pólizas cuya `cobertura` sea mayor a ese promedio (por representar mayor riesgo), aplicarles un recargo del 12% sobre la `primaMensual` (fórmula: `primaConRecargo = primaMensual * 1.12`) y mostrar número de póliza, asegurado, prima original y prima con recargo de cada una, además del total del recargo acumulado (suma de `primaConRecargo - primaMensual` de todas esas pólizas).',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-native',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-native';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  // ── Examen React (Web) — CRUD con reglas de negocio, variante única (Seguro Médico) ──
  private async seedExamTemplateReactCrudSeguroMedico(admin: User) {
    // Reutiliza el mismo generador genérico `buildReactCrudExamFiles` (mismo que "React — CRUD y
    // pantallas de lógica (API real)") — solo se agrega la variante `seguro-medico` (ver
    // `practice-variants.config.ts`) y sus preguntas, sin tocar código. Ejercicios 2 y 3 distintos
    // a los del resto de variantes de ese template (no son un promedio/suma simple): mismo patrón
    // de cálculo que usa "React Native, CRUD con reglas de negocio — Seguro Médico (API real)".
    const templateName = 'React — CRUD y pantallas de lógica — Seguro Médico (API real)';
    const description =
      'Examen de React Web de una sola variante (Seguro Médico), partiendo del ejemplo de ' +
      'referencia ToDo (ver ENUNCIADO.md): CRUD completo contra la API de práctica (6 pts), ' +
      'manejando además el error de la regla de negocio de la variante (número de póliza único), ' +
      'y 2 páginas de cálculo (2 pts c/u) con lógica algo más elaborada que un promedio o una ' +
      'suma simple.';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Seguro Médico',
      order_index: 0,
      questions: [
        {
          order: 1, points: 6, title: 'CRUD de pólizas de seguro médico contra la API',
          statement: 'Construye la página de CRUD (duplicando/adaptando el ejemplo de referencia ToDo, ver ENUNCIADO.md) que consuma la API de práctica para gestionar las pólizas de un seguro médico. El recurso maneja los campos: numeroPoliza, asegurado, tipoPlan, primaMensual, cobertura, fechaVencimiento y activa. Debe permitir: (1) listar las pólizas mostrando al menos numeroPoliza, asegurado, tipoPlan y primaMensual; (2) crear una póliza nueva desde un formulario con todos los campos; (3) editar una póliza existente; (4) eliminar una póliza. La API rechaza con error 409 la creación/edición de una póliza con un `numeroPoliza` ya usado por otro registro: tu página debe mostrarle ese mensaje de error al usuario en vez de fallar silenciosamente. Actualiza la lista en pantalla después de cada operación.',
        },
        {
          order: 2, points: 2, title: 'Total recaudado por pólizas activas',
          statement: 'En tu propia página de cálculo (duplicando/adaptando la página de referencia, ver ENUNCIADO.md), calcula y muestra: el total mensual recaudado por pólizas con `activa == true` (suma de `primaMensual` de esas pólizas), el total anual proyectado (ese total mensual multiplicado por 12) y la cantidad de pólizas activas.',
        },
        {
          order: 3, points: 2, title: 'Recargo del 12% a pólizas con cobertura por encima del promedio',
          statement: 'En tu propia página de cálculo (duplicando/adaptando la página de referencia, ver ENUNCIADO.md), calcula primero la `cobertura` promedio de todas las pólizas; luego, a las pólizas cuya `cobertura` sea mayor a ese promedio (por representar mayor riesgo), aplícales un recargo del 12% sobre la `primaMensual` (fórmula: `primaConRecargo = primaMensual * 1.12`) y muestra número de póliza, asegurado, prima original y prima con recargo de cada una, además del total del recargo acumulado (suma de `primaConRecargo - primaMensual` de todas esas pólizas).',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-crud',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-crud';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  private async seedExamTemplateReactRealApi(admin: User) {
    // Template separado de "React, componentes y Tests con Vitest" (que se mantiene sin tocar).
    // Reutiliza el mismo generador (`buildReactExamFiles`, ya actualizado para consumir la API
    // real de la variante vía `fetch`) — mismas 4 variantes y preguntas.
    const templateName = 'React — CRUD y Tests con Vitest (API real)';
    const description =
      'Examen de React + TypeScript con 4 variantes temáticas. Cada proyecto trae un componente y ' +
      'una página de referencia YA RESUELTOS que consultan la API real de tu variante con `fetch` ' +
      '(junto con `Acordeon`, un componente genérico también resuelto — las 3 piezas traen su test ' +
      'como guía de estilo) y una 2da página de lista filtrada + un badge de estado + un contador de ' +
      'pasos, todos YA IMPLEMENTADOS, cada uno con un comportamiento (filtro + contador derivado, ' +
      'badge según estado, paso configurable) que NO está en la pieza de referencia. El alumno no ' +
      'programa esas piezas: su único trabajo es escribir los 3 archivos de test que faltan, ' +
      'cubriendo también esos comportamientos (copiar los tests de referencia cambiando nombres de ' +
      'variables no alcanza para cubrirlos).';

    // Mismas `questions` que seedExamTemplateReact (comparten el mismo generador
    // `buildReactExamFiles` en playground.service.ts, dispatcheado por `language === 'react'`) — ver
    // ese método para el detalle de lo que se evalúa en cada una.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de página filtrada',
        statement: 'Escribe `<Recurso>ListaFiltradaPage.test.tsx` (mínimo 4 tests): mockeá `fetch` y verificá que se llama al endpoint correcto; que solo se listan (`data-testid="lista-filtrada-<recurso>"`) los registros con el campo booleano de la variante en `true`; que el contador (`data-testid="<recurso>-filtrados-count"`) muestra la cantidad correcta de resultados filtrados; y que si ningún registro cumple la condición la lista queda vacía y el contador muestra 0.',
      },
      {
        order: 2, points: 4, title: 'Tests de componentes (Badge y ContadorPasos)',
        statement: 'Escribe `<Recurso>Badge.test.tsx` (mínimo 3 tests: con un item con el campo booleano en `true` el badge —`data-testid="<recurso>-badge"`— muestra el texto correspondiente a "Sí"; con el campo en `false` muestra "No"; y el badge cambia de clase CSS según el estado —`badge-on` / `badge-off`—) y `ContadorPasos.test.tsx` (mínimo 3 tests: valor inicial en 0; el botón `aria-label="Sumar paso"` incrementa el valor mostrado en `data-testid="valor-pasos"` según el `paso` configurado —no siempre +1—; el botón `aria-label="Restar paso"` no baja el valor de 0 y se deshabilita en 0).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'La página `<Recurso>ListaFiltradaPage`, el componente `<Recurso>Badge` y `ContadorPasos` tienen cada uno un comportamiento (filtro + contador derivado, badge de estado según el campo booleano, paso configurable no siempre +1) que NO existe en la página/componente de referencia: los tests que solo copian los del recurso de referencia cambiando nombres no los cubren y pierden estos puntos. Se evalúa que los 3 archivos de test incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    // Nota: no se usa la variante "Tareas" — el ejemplo de referencia (Card/ListaPage YA
    // resueltos) ya consume esa misma variante ("tareas") internamente en algunos casos de
    // prueba previos; para evitar confusión no se asigna como variante del alumno acá.
    // Tampoco se usa "Papelería" — es la variante exclusiva del examen de una sola variante
    // (`seedExamTemplateReactRealApiSingle`); se usa "Nómina" para que ambos templates queden
    // con variantes totalmente distintas entre sí.
    const versions: { theme_name: string; order_index: number }[] = [
      { theme_name: 'Ropa', order_index: 0 },
      { theme_name: 'Libros', order_index: 1 },
      { theme_name: 'Farmacia', order_index: 2 },
      { theme_name: 'Nómina', order_index: 3 },
    ];

    // Upsert: mismo criterio que seedExamTemplateReact (conserva IDs si el template ya existe,
    // y refresca descripción/preguntas si cambian entre deploys).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactRealApiSingle(admin: User) {
    // Variante única (Papelería) — la misma que usan los "Ejercicio único" de Flutter/React/RN.
    const templateName = 'React — CRUD y Tests con Vitest (API real) (Ejercicio único)';
    const description =
      'Examen de React + TypeScript de una sola variante (Papelería): componente y página de ' +
      'referencia YA RESUELTOS que consultan la API real de tu variante con `fetch` (junto con ' +
      '`Acordeon`, con su test como guía de estilo) y una 2da página de lista filtrada + un badge de ' +
      'estado + un contador de pasos, todos YA IMPLEMENTADOS, cada uno con un comportamiento ' +
      'adicional que el alumno debe cubrir con sus propios tests.';

    // Mismas `questions` que seedExamTemplateReactRealApi — ver ese método para el detalle.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Tests de página filtrada',
        statement: 'Escribe `<Recurso>ListaFiltradaPage.test.tsx` (mínimo 4 tests): mockeá `fetch` y verificá que se llama al endpoint correcto; que solo se listan (`data-testid="lista-filtrada-<recurso>"`) los registros con el campo booleano de la variante en `true`; que el contador (`data-testid="<recurso>-filtrados-count"`) muestra la cantidad correcta de resultados filtrados; y que si ningún registro cumple la condición la lista queda vacía y el contador muestra 0.',
      },
      {
        order: 2, points: 4, title: 'Tests de componentes (Badge y ContadorPasos)',
        statement: 'Escribe `<Recurso>Badge.test.tsx` (mínimo 3 tests: con un item con el campo booleano en `true` el badge —`data-testid="<recurso>-badge"`— muestra el texto correspondiente a "Sí"; con el campo en `false` muestra "No"; y el badge cambia de clase CSS según el estado —`badge-on` / `badge-off`—) y `ContadorPasos.test.tsx` (mínimo 3 tests: valor inicial en 0; el botón `aria-label="Sumar paso"` incrementa el valor mostrado en `data-testid="valor-pasos"` según el `paso` configurado —no siempre +1—; el botón `aria-label="Restar paso"` no baja el valor de 0 y se deshabilita en 0).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'La página `<Recurso>ListaFiltradaPage`, el componente `<Recurso>Badge` y `ContadorPasos` tienen cada uno un comportamiento (filtro + contador derivado, badge de estado según el campo booleano, paso configurable no siempre +1) que NO existe en la página/componente de referencia: los tests que solo copian los del recurso de referencia cambiando nombres no los cubren y pierden estos puntos. Se evalúa que los 3 archivos de test incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    const version: { theme_name: string; order_index: number } = { theme_name: 'Papelería', order_index: 0 };

    // Upsert: mismo criterio que seedExamTemplateReactSingle (conserva IDs si el template ya existe).
    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
    }
  }

  private async seedExamTemplateReactCrudRealApi(admin: User) {
    const templateName = 'React — CRUD y pantallas de lógica (API real)';
    const description =
      'Examen de React Web con 4 variantes temáticas (mismas que "Flutter — CRUD y pantallas de lógica ' +
      '(API real)"): aplicación principal con router + menú de navegación — CRUD contra la API de práctica ' +
      '(7 pts) y 2 pantallas de cálculo (1.5 pts c/u) — más un ejemplo de referencia (ToDo) ' +
      'accesible desde el menú.';

    const versions: { theme_name: string; order_index: number; questions: ExamQuestion[] }[] = [
      {
        theme_name: 'Ropa', order_index: 0,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de tienda de ropa contra la API',
            statement: 'Construye la página de CRUD (accedida desde el menú de navegación) que consuma la API de práctica (ver ENUNCIADO.md) para gestionar el catálogo de una tienda de ropa. El recurso maneja los campos: prenda, talla, color, categoria, precio, stock y disponible. Debe permitir: (1) listar las prendas mostrando al menos prenda, categoria, precio y stock; (2) crear una prenda nueva desde un formulario con todos los campos; (3) editar una prenda existente; (4) eliminar una prenda. Usa las funciones de API ya provistas y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Valor total del inventario',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra el valor total del inventario: la suma de precio × stock de todas las prendas con disponible == true.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio de prendas disponibles',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra el precio promedio de las prendas con disponible == true.',
          },
        ],
      },
      {
        theme_name: 'Libros', order_index: 1,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de biblioteca contra la API',
            statement: 'Construye la página de CRUD (accedida desde el menú de navegación) que consuma la API de práctica (ver ENUNCIADO.md) para gestionar el catálogo de una biblioteca. El recurso maneja los campos: titulo, autor, genero, precio, ejemplares, anioPublicacion y disponible. Debe permitir: (1) listar los libros mostrando al menos titulo, autor, precio y ejemplares; (2) crear un libro nuevo desde un formulario con todos los campos; (3) editar un libro existente; (4) eliminar un libro. Usa las funciones de API ya provistas y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Libros agotados',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), cuenta cuántos libros tienen ejemplares igual a 0 ("agotados") y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Precio promedio del catálogo',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra el precio promedio de todos los libros del catálogo.',
          },
        ],
      },
      {
        theme_name: 'Farmacia', order_index: 2,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de farmacia contra la API',
            statement: 'Construye la página de CRUD (accedida desde el menú de navegación) que consuma la API de práctica (ver ENUNCIADO.md) para gestionar el inventario de una farmacia. El recurso maneja los campos: medicamento, presentacion, laboratorio, precio, existencias, requiereReceta y fechaVencimiento. Debe permitir: (1) listar los medicamentos mostrando al menos medicamento, presentacion, precio y existencias; (2) crear un medicamento nuevo desde un formulario con todos los campos; (3) editar un medicamento existente; (4) eliminar un medicamento. Usa las funciones de API ya provistas y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Medicamentos con stock bajo',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), cuenta cuántos medicamentos tienen existencias menores a 5 unidades y muestra ese total.',
          },
          {
            order: 3, points: 1.5, title: 'Total con descuento por volumen',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra la suma de los precios aplicando un 10% de descuento a los medicamentos cuyas existencias sean mayores a 20 unidades (el resto sin descuento).',
          },
        ],
      },
      {
        theme_name: 'Nómina', order_index: 3,
        questions: [
          {
            order: 1, points: 7, title: 'CRUD de nómina de empleados contra la API',
            statement: 'Construye la página de CRUD (accedida desde el menú de navegación) que consuma la API de práctica (ver ENUNCIADO.md) para gestionar la nómina de empleados de una empresa. El recurso maneja los campos: nombre, cargo, departamento, salarioBase, antiguedad, codigoEmpleado y activo. Debe permitir: (1) listar los empleados mostrando al menos nombre, cargo, departamento y salarioBase; (2) crear un empleado nuevo desde un formulario con todos los campos; (3) editar un empleado existente; (4) eliminar un empleado. Usa las funciones de API ya provistas y actualiza la lista en pantalla después de cada operación.',
          },
          {
            order: 2, points: 1.5, title: 'Nómina total mensual',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra la suma de salarioBase de todos los empleados con activo == true (la nómina total mensual).',
          },
          {
            order: 3, points: 1.5, title: 'Antigüedad promedio',
            statement: 'En tu propia página de cálculo (accedida desde el menú de navegación), calcula y muestra la antigüedad promedio (campo antiguedad) de los empleados con activo == true.',
          },
        ],
      },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-crud',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react-crud';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = v.questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions: v.questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactCrudRealApiSingle(admin: User) {
    const templateName = 'React — CRUD y pantallas de lógica (API real) (Ejercicio único)';
    const description =
      'Examen de React Web de una sola variante (Papelería), partiendo del ejemplo de referencia ToDo ' +
      '(ver ENUNCIADO.md): CRUD completo contra la API de práctica (7 pts) y 2 páginas de cálculo ' +
      '(1.5 pts c/u).';

    const version: { theme_name: string; order_index: number; questions: ExamQuestion[] } = {
      theme_name: 'Papelería',
      order_index: 0,
      questions: [
        {
          order: 1, points: 7, title: 'CRUD de papelería contra la API',
          statement: 'Construye el CRUD (duplicando/adaptando el ejemplo de referencia ToDo, ver ENUNCIADO.md) para gestionar el inventario de una papelería, consumiendo la API de práctica de tu variante. El recurso maneja los campos: producto, marca, categoria, precio, stock, codigo y disponible. Debe permitir: (1) listar los productos mostrando al menos producto, categoria, precio y stock; (2) crear un producto nuevo desde un formulario con todos los campos; (3) editar un producto existente; (4) eliminar un producto. Actualiza la lista en pantalla después de cada operación.',
        },
        {
          order: 2, points: 1.5, title: 'Valor total del inventario',
          statement: 'En tu propia página de cálculo (duplicando/adaptando la página de referencia, ver ENUNCIADO.md), calcula y muestra el valor total del inventario: la suma de precio × stock de todos los productos con disponible == true.',
        },
        {
          order: 3, points: 1.5, title: 'Precio promedio de productos disponibles',
          statement: 'En tu propia página de cálculo (duplicando/adaptando la página de referencia, ver ENUNCIADO.md), calcula y muestra el precio promedio de los productos con disponible == true.',
        },
      ],
    };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-crud',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-crud';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = version.questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions: version.questions,
        }),
      );
    }
  }

  private async seedExamTemplateReactCypress(admin: User) {
    // Usa `buildReactCypressExamFiles`: mismo proyecto base (React + Vite) que el examen
    // Vitest, pero con `cypress.config.ts`/`package.json`/`index.html` para correrse LOCAL
    // (este playground no ejecuta Cypress en vivo) — corrección manual, mismas 4 variantes.
    const templateName = 'React — CRUD y Tests E2E con Cypress (API real)';
    const description =
      'Examen de React + TypeScript con 4 variantes temáticas, evaluado con specs E2E de ' +
      'Cypress (no con Vitest). Cada proyecto trae un componente y una página de referencia ' +
      'YA RESUELTOS que consultan la API real de tu variante con `fetch` (con un spec de ' +
      'Cypress como guía) y 2 páginas más (Registro, Búsqueda) y 2 componentes más ' +
      '(ContadorLimite, ToggleControl), todos YA IMPLEMENTADOS, cada uno con un comportamiento ' +
      '(validación, filtro, límites, estado derivado) que NO está en la pieza de referencia. El ' +
      'alumno no programa esas piezas: su único trabajo es escribir los 4 specs E2E que faltan, ' +
      'cubriendo también esos comportamientos. El playground NO ejecuta Cypress en vivo — la ' +
      'corrección es manual (el profesor corre `npm run cy:run` localmente sobre el proyecto ' +
      'del alumno).';

    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Specs E2E de páginas',
        statement: 'Escribe `cypress/e2e/registro.cy.ts` (mínimo 3 tests, navegando a `/#/registro`: la lista de contactos —`data-testid="lista-contactos"`— inicia vacía; al completar nombre y edad válidos y enviar el formulario, el contacto se agrega a la lista y el formulario se limpia; al enviar con nombre vacío o edad inválida —no numérica o menor/igual a 0— se muestra un elemento con `role="alert"` y NO se agrega nada) y `cypress/e2e/busqueda.cy.ts` (mínimo 3 tests, navegando a `/#/busqueda`: se renderizan los 4 productos iniciales; al escribir un texto en el input `#filtro` la lista se filtra, sin distinguir mayúsculas/minúsculas, y `data-testid="contador-resultados"` refleja la cantidad correcta; si el filtro no coincide con ningún producto se muestra "0 resultado(s)").',
      },
      {
        order: 2, points: 4, title: 'Specs E2E de componentes',
        statement: 'Escribe `cypress/e2e/contador-limite.cy.ts` (mínimo 4 tests, navegando a `/#/componentes`: valor inicial correcto; el botón `aria-label="Sumar"` incrementa el valor de `data-testid="valor-contador"`; el valor no baja del mínimo —el botón `aria-label="Restar"` se deshabilita en el mínimo—; el valor no sube del máximo —el botón `aria-label="Sumar"` se deshabilita en el máximo—) y `cypress/e2e/toggle-control.cy.ts` (mínimo 3 tests, misma ruta: el input `aria-label="Campo editable"` empieza deshabilitado; al marcar el checkbox `#habilitar` el campo se habilita; al desmarcarlo el campo vuelve a deshabilitarse).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'RegistroPage, BusquedaPage, ContadorLimite y ToggleControl tienen cada uno un comportamiento (validación de formulario, filtro + contador derivado, límites min/max, estado derivado de un checkbox) que NO existe en la página/componente de referencia: los specs que solo copian el de referencia cambiando selectores no los cubren y pierden estos puntos. Se evalúa que los 4 specs incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    // Mismas variantes que seedExamTemplateReactRealApi (Papelería queda reservada para el
    // "Ejercicio único" — seedExamTemplateReactCypressSingle).
    const versions: { theme_name: string; order_index: number }[] = [
      { theme_name: 'Ropa', order_index: 0 },
      { theme_name: 'Libros', order_index: 1 },
      { theme_name: 'Farmacia', order_index: 2 },
      { theme_name: 'Nómina', order_index: 3 },
    ];

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-cypress',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        versions.map((v) =>
          this.examVersionsRepo.create({
            exam_template_id: template!.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        ),
      );
      return;
    }

    template.description = description;
    template.language = 'react-cypress';
    await this.examTemplatesRepo.save(template);

    const existingByTheme = new Map((template.versions ?? []).map((v) => [v.theme_name, v]));
    for (const v of versions) {
      const existing = existingByTheme.get(v.theme_name);
      if (existing) {
        existing.order_index = v.order_index;
        existing.questions = questions;
        await this.examVersionsRepo.save(existing);
      } else {
        await this.examVersionsRepo.save(
          this.examVersionsRepo.create({
            exam_template_id: template.id,
            theme_name: v.theme_name,
            order_index: v.order_index,
            questions,
          }),
        );
      }
    }
  }

  private async seedExamTemplateReactCypressSingle(admin: User) {
    // Variante única (Papelería) — la misma que usan los "Ejercicio único" de Flutter/React/RN.
    const templateName = 'React — CRUD y Tests E2E con Cypress (API real) (Ejercicio único)';
    const description =
      'Examen de React + TypeScript de una sola variante (Papelería), evaluado con specs E2E ' +
      'de Cypress: componente y página de referencia YA RESUELTOS que consultan la API real de ' +
      'tu variante con `fetch` (con un spec de Cypress como guía) y 2 páginas + 2 componentes ' +
      'más YA IMPLEMENTADOS, cada uno con un comportamiento adicional que el alumno debe cubrir ' +
      'con sus propios specs. El playground NO ejecuta Cypress en vivo — corrección manual.';

    // Mismas `questions` que seedExamTemplateReactCypress — ver ese método para el detalle.
    const questions: ExamQuestion[] = [
      {
        order: 1, points: 4, title: 'Specs E2E de páginas',
        statement: 'Escribe `cypress/e2e/registro.cy.ts` (mínimo 3 tests, navegando a `/#/registro`: la lista de contactos —`data-testid="lista-contactos"`— inicia vacía; al completar nombre y edad válidos y enviar el formulario, el contacto se agrega a la lista y el formulario se limpia; al enviar con nombre vacío o edad inválida —no numérica o menor/igual a 0— se muestra un elemento con `role="alert"` y NO se agrega nada) y `cypress/e2e/busqueda.cy.ts` (mínimo 3 tests, navegando a `/#/busqueda`: se renderizan los 4 productos iniciales; al escribir un texto en el input `#filtro` la lista se filtra, sin distinguir mayúsculas/minúsculas, y `data-testid="contador-resultados"` refleja la cantidad correcta; si el filtro no coincide con ningún producto se muestra "0 resultado(s)").',
      },
      {
        order: 2, points: 4, title: 'Specs E2E de componentes',
        statement: 'Escribe `cypress/e2e/contador-limite.cy.ts` (mínimo 4 tests, navegando a `/#/componentes`: valor inicial correcto; el botón `aria-label="Sumar"` incrementa el valor de `data-testid="valor-contador"`; el valor no baja del mínimo —el botón `aria-label="Restar"` se deshabilita en el mínimo—; el valor no sube del máximo —el botón `aria-label="Sumar"` se deshabilita en el máximo—) y `cypress/e2e/toggle-control.cy.ts` (mínimo 3 tests, misma ruta: el input `aria-label="Campo editable"` empieza deshabilitado; al marcar el checkbox `#habilitar` el campo se habilita; al desmarcarlo el campo vuelve a deshabilitarse).',
      },
      {
        order: 3, points: 2, title: 'Cobertura de casos anti-copia',
        statement: 'RegistroPage, BusquedaPage, ContadorLimite y ToggleControl tienen cada uno un comportamiento (validación de formulario, filtro + contador derivado, límites min/max, estado derivado de un checkbox) que NO existe en la página/componente de referencia: los specs que solo copian el de referencia cambiando selectores no los cubren y pierden estos puntos. Se evalúa que los 4 specs incluyan casos explícitos para ese comportamiento adicional de cada pieza.',
      },
    ];

    const version: { theme_name: string; order_index: number } = { theme_name: 'Papelería', order_index: 0 };

    let template = await this.examTemplatesRepo.findOne({
      where: { name: templateName },
      relations: ['versions'],
    });

    if (!template) {
      template = await this.examTemplatesRepo.save(
        this.examTemplatesRepo.create({
          name: templateName,
          description,
          language: 'react-cypress',
          created_by: admin.id,
        }),
      );
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
      return;
    }

    template.description = description;
    template.language = 'react-cypress';
    await this.examTemplatesRepo.save(template);

    const existing = (template.versions ?? []).find((v) => v.theme_name === version.theme_name);
    if (existing) {
      existing.order_index = version.order_index;
      existing.questions = questions;
      await this.examVersionsRepo.save(existing);
    } else {
      await this.examVersionsRepo.save(
        this.examVersionsRepo.create({
          exam_template_id: template.id,
          theme_name: version.theme_name,
          order_index: version.order_index,
          questions,
        }),
      );
    }
  }

  // ── LMS: curso de prueba (profesor + 2 alumnos matriculados) ────────────────
  // Reutiliza los fixtures ya sembrados arriba (teacher@higueraf.dev,
  // alumno1/2.prueba@higueraf.dev) — pensado para que el profesor pueda probar
  // de punta a punta crear tareas/cuestionarios/etc. sin partir de cero, y para
  // probar el flujo de cuestionario con SEB/pantalla completa (ver
  // `config.requireSeb` en la actividad de tipo `quiz` de abajo).
  private async seedLmsTestCourse(teacher: User, students: User[]) {
    const slug = 'curso-de-prueba-lms';

    let course = await this.lmsCoursesRepo.findOne({ where: { slug } });
    if (!course) {
      course = await this.lmsCoursesRepo.save(
        this.lmsCoursesRepo.create({
          title: 'Curso de Prueba — LMS',
          slug,
          description: 'Curso de prueba para validar el flujo completo del LMS: tareas, cuestionarios, entregas y calificación.',
          status: LmsCourseStatus.PUBLISHED,
          teacher_id: teacher.id,
        }),
      );
    }

    let unit = await this.lmsUnitsRepo.findOne({ where: { course_id: course.id, title: 'Unidad 1' } });
    if (!unit) {
      unit = await this.lmsUnitsRepo.save(
        this.lmsUnitsRepo.create({ course_id: course.id, title: 'Unidad 1', order: 1, status: 'PUBLISHED' }),
      );
    }

    let assignment = await this.lmsActivitiesRepo.findOne({ where: { unit_id: unit.id, type: 'assignment' } });
    if (!assignment) {
      assignment = await this.lmsActivitiesRepo.save(
        this.lmsActivitiesRepo.create({
          unit_id: unit.id,
          type: 'assignment',
          title: 'Tarea de ejemplo',
          instructions: 'Sube un archivo con la solución del ejercicio propuesto en clase.',
          order: 1,
          status: 'PUBLISHED',
          max_score: 10,
          config: {},
        }),
      );
    }

    let quiz = await this.lmsActivitiesRepo.findOne({ where: { unit_id: unit.id, type: 'quiz' } });
    if (!quiz) {
      quiz = await this.lmsActivitiesRepo.save(
        this.lmsActivitiesRepo.create({
          unit_id: unit.id,
          type: 'quiz',
          title: 'Cuestionario de ejemplo',
          instructions: 'Responde las siguientes preguntas. Este cuestionario requiere pantalla completa.',
          order: 2,
          status: 'PUBLISHED',
          max_score: 10,
          config: { requireSeb: true },
        }),
      );

      const q1 = await this.lmsQuizQuestionsRepo.save(
        this.lmsQuizQuestionsRepo.create({
          activity_id: quiz.id,
          text: '¿Cuál es la capital de Ecuador?',
          type: LmsQuestionType.MULTIPLE_CHOICE,
          order: 1,
        }),
      );
      await this.lmsQuizOptionsRepo.save([
        this.lmsQuizOptionsRepo.create({ question_id: q1.id, text: 'Quito', is_correct: true, order: 1 }),
        this.lmsQuizOptionsRepo.create({ question_id: q1.id, text: 'Guayaquil', is_correct: false, order: 2 }),
        this.lmsQuizOptionsRepo.create({ question_id: q1.id, text: 'Cuenca', is_correct: false, order: 3 }),
      ]);

      const q2 = await this.lmsQuizQuestionsRepo.save(
        this.lmsQuizQuestionsRepo.create({
          activity_id: quiz.id,
          text: '¿Cuáles de los siguientes son lenguajes de programación?',
          type: LmsQuestionType.MULTI_ANSWER,
          order: 2,
        }),
      );
      await this.lmsQuizOptionsRepo.save([
        this.lmsQuizOptionsRepo.create({ question_id: q2.id, text: 'TypeScript', is_correct: true, order: 1 }),
        this.lmsQuizOptionsRepo.create({ question_id: q2.id, text: 'Python', is_correct: true, order: 2 }),
        this.lmsQuizOptionsRepo.create({ question_id: q2.id, text: 'HTML', is_correct: false, order: 3 }),
      ]);

      await this.lmsQuizQuestionsRepo.save(
        this.lmsQuizQuestionsRepo.create({
          activity_id: quiz.id,
          text: 'Explica brevemente qué es una API REST.',
          type: LmsQuestionType.OPEN,
          order: 3,
        }),
      );
    }

    for (const student of students) {
      const existingEnrollment = await this.lmsEnrollmentsRepo.findOne({
        where: { course_id: course.id, student_id: student.id },
      });
      if (!existingEnrollment) {
        await this.lmsEnrollmentsRepo.save(
          this.lmsEnrollmentsRepo.create({
            course_id: course.id,
            student_id: student.id,
            status: LmsEnrollmentStatus.ACTIVE,
          }),
        );
      }
    }
  }

  // ════════════════════════════════════════════════════════════════════════════
  // Helpers
  // ════════════════════════════════════════════════════════════════════════════

  private async makePage(lesson: Lesson, title: string, order: number, minutes: number, markdown: string) {
    const page = await this.pagesRepo.save(
      this.pagesRepo.create({ lesson, title, order, estimated_minutes: minutes, status: 'PUBLISHED' }),
    );
    await this.blocksRepo.save(
      this.blocksRepo.create({ page, type: 'markdown', order: 1, data: { markdown } }),
    );
    return page;
  }

  private async ensureRole(name: string, permissions: string[]) {
    let role = await this.rolesRepo.findOne({ where: { name } });
    if (!role) role = await this.rolesRepo.save(this.rolesRepo.create({ name, permissions }));
    return role;
  }

  private async ensureUser(
    email: string, password: string,
    firstName: string, lastName: string,
    role: Role, status: UserStatus = UserStatus.APPROVED,
  ) {
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) return existing;
    const password_hash = await bcrypt.hash(password, 10);
    return this.usersRepo.save(
      this.usersRepo.create({ email, password_hash, first_name: firstName, last_name: lastName, role, status, is_active: true }),
    );
  }
}
