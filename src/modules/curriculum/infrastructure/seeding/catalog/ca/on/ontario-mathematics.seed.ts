import type { OfficialCurriculumProfileSeed } from '../../types';

export const ontarioMathematicsCurriculum: OfficialCurriculumProfileSeed = {
  shortCode: 'CA-ON-MATH',
  name: 'Ontario Mathematics Curriculum',
  countryCode: 'CA',
  jurisdictionCode: 'CA-ON',
  authority: 'Ontario Ministry of Education',
  description:
    'Ontario Secondary Mathematics curriculum framework. Currently includes complete Grade 10 Academic (MPM2D) and Grade 10 Applied (MFM2P) expectations (Revised: 2005).',
  version: 'Grades 9 and 10: Mathematics (Grade 10, 2005 Revised)',
  sourceUrl: 'https://www.edu.gov.on.ca/eng/curriculum/secondary/math910curr.pdf',
  nodes: [
    // =========================================================================
    // Key Stage & Grade Root (Secondary Education -> Grade 10 -> Courses)
    // =========================================================================
    {
      code: 'CA-ON-MATH-SEC',
      name: 'Secondary Education (Grades 9–12)',
      nodeType: 'keystage',
      gradeLevel: 'Grades 9–12',
      educationStage: 'secondary',
      description:
        'Ontario Secondary School Diploma (OSSD) curriculum framework covering Grades 9 through 12.',
      platformSubjectCode: 'MAT',
    },
    {
      code: 'CA-ON-MATH-GR10',
      name: 'Grade 10',
      nodeType: 'grade',
      gradeLevel: 'Grade 10',
      gradeNumber: 10,
      educationStage: 'secondary',
      description:
        'Ontario Secondary Grade 10 Mathematics courses (Academic and Applied).',
      parentCode: 'CA-ON-MATH-SEC',
    },

    // =========================================================================
    // COURSE 1: Principles of Mathematics, Grade 10, Academic (MPM2D)
    // =========================================================================
    {
      code: 'CA-ON-MPM2D',
      name: 'Principles of Mathematics, Grade 10, Academic (MPM2D)',
      nodeType: 'course',
      gradeLevel: 'Grade 10',
      gradeNumber: 10,
      courseCode: 'MPM2D',
      educationStage: 'secondary',
      description:
        'This course enables students to broaden their understanding of relationships and extend their problem-solving and algebraic skills through investigation, the effective use of technology, and abstract reasoning. Students will explore quadratic relations and their applications; solve and apply linear systems; verify properties of geometric figures using analytic geometry; and investigate the trigonometry of right and acute triangles. Students will reason mathematically and communicate their thinking as they solve multi-step problems. Prerequisite: Principles of Mathematics, Grade 9, Academic (MPM1D / MTH1W).',
      parentCode: 'CA-ON-MATH-GR10',
    },

    // -------------------------------------------------------------------------
    // MPM2D Strand 1: Mathematical Process Expectations
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MPM2D-MP',
      name: 'Mathematical Process Expectations',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'The mathematical processes are to be integrated into student learning in all areas of Principles of Mathematics, Grade 10, Academic (MPM2D).',
      parentCode: 'CA-ON-MPM2D',
    },
    {
      code: 'CA-ON-MPM2D-MP1',
      name: 'Mathematical Processes',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Core mathematical thinking, reasoning, tool selection, connecting, representing, and communication expectations applied across all strands of MPM2D.',
      parentCode: 'CA-ON-MPM2D-MP',
    },
    {
      code: 'CA-ON-MPM2D.MP.1',
      name: 'Problem Solving: develop, select, apply, and compare problem-solving strategies',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop, select, apply, and compare a variety of problem-solving strategies as students pose and solve problems and conduct investigations, to help deepen their mathematical understanding.',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.2',
      name: 'Reasoning and Proving: make conjectures, use counter-examples, and justify conclusions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop and apply reasoning skills (e.g., recognition of relationships, generalization through inductive reasoning, use of counter-examples) to make mathematical conjectures, assess conjectures, justify conclusions, and plan and construct organized mathematical arguments.',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.3',
      name: 'Reflecting: monitor thinking, assess strategies, and verify reasonableness of results',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Demonstrate reflecting on and monitoring thinking to clarify understanding when completing an investigation or solving a problem (e.g., assessing effectiveness of strategies, proposing alternative approaches, judging reasonableness of results, verifying solutions).',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.4',
      name: 'Selecting Tools and Computational Strategies: choose concrete, visual, and electronic tools',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Select and use a variety of concrete, visual, and electronic learning tools and appropriate computational strategies to investigate mathematical ideas and solve problems.',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.5',
      name: 'Connecting: relate concepts across mathematics and real-world contexts',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Make connections among mathematical concepts and procedures, and relate mathematical ideas to situations or phenomena drawn from other contexts (e.g., other curriculum areas, daily life, current events, art and culture, sports).',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.6',
      name: 'Representing: create, compare, and apply multiple mathematical representations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Create a variety of representations of mathematical ideas (e.g., numeric, geometric, algebraic, graphical, pictorial representations; onscreen dynamic representations), connect and compare them, and select and apply appropriate representations to solve problems.',
      parentCode: 'CA-ON-MPM2D-MP1',
    },
    {
      code: 'CA-ON-MPM2D.MP.7',
      name: 'Communicating: express mathematical thinking orally, visually, and in writing',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Communicate mathematical thinking orally, visually, and in writing, using mathematical vocabulary and a variety of appropriate representations, and observing mathematical conventions.',
      parentCode: 'CA-ON-MPM2D-MP1',
    },

    // -------------------------------------------------------------------------
    // MPM2D Strand 2: Quadratic Relations of the Form y = ax² + bx + c
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MPM2D-QR',
      name: 'Quadratic Relations of the Form y = ax² + bx + c',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Determine the basic properties of quadratic relations; relate transformations of the graph of y = x² to the algebraic representation y = a(x - h)² + k; solve quadratic equations and interpret solutions with respect to the corresponding relations; solve problems involving quadratic relations.',
      parentCode: 'CA-ON-MPM2D',
    },
    {
      code: 'CA-ON-MPM2D-QR1',
      name: 'Investigating the Basic Properties of Quadratic Relations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Determine the basic properties of quadratic relations through data collection, graphing, finite differences, and comparison with exponential growth.',
      parentCode: 'CA-ON-MPM2D-QR',
    },
    {
      code: 'CA-ON-MPM2D.QR.1.1',
      name: 'Collect quadratic data, graph it, and draw a curve of best fit',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Collect data that can be represented as a quadratic relation, from experiments using appropriate equipment and technology (e.g., concrete materials, scientific probes, graphing calculators), or from secondary sources (e.g., the Internet, Statistics Canada); graph the data and draw a curve of best fit, if appropriate, with or without the use of technology.',
      parentCode: 'CA-ON-MPM2D-QR1',
    },
    {
      code: 'CA-ON-MPM2D.QR.1.2',
      name: 'Verify that y = ax² + bx + c graphs as a parabola with constant second differences',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation with and without the use of technology, that a quadratic relation of the form y = ax² + bx + c (a != 0) can be graphically represented as a parabola, and that the table of values yields a constant second difference.',
      parentCode: 'CA-ON-MPM2D-QR1',
    },
    {
      code: 'CA-ON-MPM2D.QR.1.3',
      name: 'Identify key features of a parabola (axis of symmetry, vertex, y-intercept, zeros, max/min)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify the key features of a graph of a parabola (i.e., the equation of the axis of symmetry, the coordinates of the vertex, the y-intercept, the zeros, and the maximum or minimum value), and use the appropriate terminology to describe them.',
      parentCode: 'CA-ON-MPM2D-QR1',
    },
    {
      code: 'CA-ON-MPM2D.QR.1.4',
      name: 'Compare y = x² and y = 2^x and determine zero and negative exponent rules',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Compare, through investigation using technology, the features of the graph of y = x² and the graph of y = 2^x, and determine the meaning of a negative exponent and of zero as an exponent (e.g., by examining patterns in a table of values for y = 2^x; by applying the exponent rules for multiplication and division).',
      parentCode: 'CA-ON-MPM2D-QR1',
    },

    {
      code: 'CA-ON-MPM2D-QR2',
      name: 'Relating the Graph of y = x² and Its Transformations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Relate transformations of the graph of y = x² to the algebraic representation y = a(x - h)² + k.',
      parentCode: 'CA-ON-MPM2D-QR',
    },
    {
      code: 'CA-ON-MPM2D.QR.2.1',
      name: 'Investigate effects of parameters a, h, and k on the graph of y = x²',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify, through investigation using technology, the effect on the graph of y = x² of transformations (i.e., translations, reflections in the x-axis, vertical stretches or compressions) by considering separately each parameter a, h, and k (i.e., y = x² + k, y = (x - h)², and y = ax²).',
      parentCode: 'CA-ON-MPM2D-QR2',
    },
    {
      code: 'CA-ON-MPM2D.QR.2.2',
      name: 'Explain roles of a, h, and k in y = a(x - h)² + k and identify vertex & axis of symmetry',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explain the roles of a, h, and k in y = a(x - h)² + k, using the appropriate terminology to describe the transformations, and identify the vertex and the equation of the axis of symmetry.',
      parentCode: 'CA-ON-MPM2D-QR2',
    },
    {
      code: 'CA-ON-MPM2D.QR.2.3',
      name: 'Sketch y = a(x - h)² + k by hand using transformations and verify with technology',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Sketch, by hand, the graph of y = a(x - h)² + k by applying transformations to the graph of y = x² (e.g., sketch y = -1/2(x - 3)² + 4 and verify using technology).',
      parentCode: 'CA-ON-MPM2D-QR2',
    },
    {
      code: 'CA-ON-MPM2D.QR.2.4',
      name: 'Determine the vertex-form equation y = a(x - h)² + k of a given parabola graph',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the equation, in the form y = a(x - h)² + k, of a given graph of a parabola.',
      parentCode: 'CA-ON-MPM2D-QR2',
    },

    {
      code: 'CA-ON-MPM2D-QR3',
      name: 'Solving Quadratic Equations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve quadratic equations and interpret the solutions with respect to the corresponding relations.',
      parentCode: 'CA-ON-MPM2D-QR',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.1',
      name: 'Expand and simplify second-degree polynomial expressions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Expand and simplify second-degree polynomial expressions [e.g., (2x + 5)², (2x - y)(x + 3y)], using a variety of tools (e.g., algebra tiles, diagrams, computer algebra systems, paper and pencil) and strategies (e.g., patterning).',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.2',
      name: 'Factor polynomial expressions (common factors, trinomials, differences of squares)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Factor polynomial expressions involving common factors, trinomials, and differences of squares [e.g., 2x² + 4x, 2x - 2y + ax - ay, x² - x - 6, 2a² + 11a + 5, 4x² - 25], using a variety of tools and strategies.',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.3',
      name: 'Connect factors of a quadratic expression to x-intercepts of y = a(x - r)(x - s)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation, and describe the connection between the factors of a quadratic expression and the x-intercepts (i.e., the zeros) of the graph of the corresponding quadratic relation, expressed in the form y = a(x - r)(x - s).',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.4',
      name: 'Interpret real and non-real roots of quadratic equations and relate to x-intercepts',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Interpret real and non-real roots of quadratic equations, through investigation using graphing technology, and relate the roots to the x-intercepts of the corresponding relations.',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.5',
      name: 'Express y = ax² + bx + c in vertex form y = a(x - h)² + k by completing the square',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Express y = ax² + bx + c in the form y = a(x - h)² + k by completing the square in situations involving no fractions, using a variety of tools (e.g., concrete materials, diagrams, paper and pencil).',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.6',
      name: 'Sketch or graph y = ax² + bx + c using intercepts, symmetry, completing square, or technology',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Sketch or graph a quadratic relation whose equation is given in the form y = ax² + bx + c, using a variety of methods (e.g., intercepts and symmetry, completing the square and transformations, graphing technology).',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.7',
      name: 'Explore the algebraic development of the quadratic formula',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explore the algebraic development of the quadratic formula (e.g., given the algebraic development, connect the steps to a numerical example; follow a demonstration of the algebraic development).',
      parentCode: 'CA-ON-MPM2D-QR3',
    },
    {
      code: 'CA-ON-MPM2D.QR.3.8',
      name: 'Solve quadratic equations with real roots by factoring, quadratic formula, and graphing',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve quadratic equations that have real roots, using a variety of methods (i.e., factoring, using the quadratic formula, graphing) and verify solutions algebraically and graphically.',
      parentCode: 'CA-ON-MPM2D-QR3',
    },

    {
      code: 'CA-ON-MPM2D-QR4',
      name: 'Solving Problems Involving Quadratic Relations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems involving quadratic relations in mathematical and realistic contexts.',
      parentCode: 'CA-ON-MPM2D-QR',
    },
    {
      code: 'CA-ON-MPM2D.QR.4.1',
      name: 'Determine zeros and max/min values of quadratic relations graphically or algebraically',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the zeros and the maximum or minimum value of a quadratic relation from its graph (i.e., using graphing calculators or graphing software) or from its defining equation (i.e., by applying algebraic techniques).',
      parentCode: 'CA-ON-MPM2D-QR4',
    },
    {
      code: 'CA-ON-MPM2D.QR.4.2',
      name: 'Solve problems arising from realistic situations represented by quadratic graphs or equations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems arising from a realistic situation represented by a graph or an equation of a quadratic relation, with and without the use of technology (e.g., projectile height over time: maximum height, time to hit the ground, time interval above a threshold height).',
      parentCode: 'CA-ON-MPM2D-QR4',
    },

    // -------------------------------------------------------------------------
    // MPM2D Strand 3: Analytic Geometry
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MPM2D-AG',
      name: 'Analytic Geometry',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Model and solve problems involving the intersection of two straight lines; solve problems using analytic geometry involving properties of lines and line segments; verify geometric properties of triangles and quadrilaterals, using analytic geometry.',
      parentCode: 'CA-ON-MPM2D',
    },
    {
      code: 'CA-ON-MPM2D-AG1',
      name: 'Using Linear Systems to Solve Problems',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Model and solve problems involving the intersection of two straight lines.',
      parentCode: 'CA-ON-MPM2D-AG',
    },
    {
      code: 'CA-ON-MPM2D.AG.1.1',
      name: 'Solve two-variable linear systems algebraically by substitution or elimination',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve systems of two linear equations involving two variables, using the algebraic method of substitution or elimination, and verify algebraically and graphically.',
      parentCode: 'CA-ON-MPM2D-AG1',
    },
    {
      code: 'CA-ON-MPM2D.AG.1.2',
      name: 'Solve realistic word problems modeled by systems of two linear equations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems that arise from realistic situations described in words or represented by linear systems of two equations involving two variables, by choosing an appropriate algebraic or graphical method.',
      parentCode: 'CA-ON-MPM2D-AG1',
    },

    {
      code: 'CA-ON-MPM2D-AG2',
      name: 'Solving Problems Involving Properties of Line Segments',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems using analytic geometry involving properties of lines, line segments, and circles.',
      parentCode: 'CA-ON-MPM2D-AG',
    },
    {
      code: 'CA-ON-MPM2D.AG.2.1',
      name: 'Develop and apply the midpoint formula for a line segment',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop the formula for the midpoint of a line segment, and use this formula to solve problems (e.g., determine the coordinates of the midpoints of the sides of a triangle, given vertex coordinates, and verify concretely or with dynamic geometry software).',
      parentCode: 'CA-ON-MPM2D-AG2',
    },
    {
      code: 'CA-ON-MPM2D.AG.2.2',
      name: 'Develop and apply the length formula for a line segment',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop the formula for the length of a line segment, and use this formula to solve problems (e.g., determine lengths of line segments joining midpoints of triangle sides and verify using dynamic geometry software).',
      parentCode: 'CA-ON-MPM2D-AG2',
    },
    {
      code: 'CA-ON-MPM2D.AG.2.3',
      name: 'Develop the equation x² + y² = r² for a circle centred at (0, 0)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop the equation for a circle with centre (0, 0) and radius r, by applying the formula for the length of a line segment.',
      parentCode: 'CA-ON-MPM2D-AG2',
    },
    {
      code: 'CA-ON-MPM2D.AG.2.4',
      name: 'Find radius, write equations, and sketch circles in the form x² + y² = r²',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the radius of a circle with centre (0, 0), given its equation; write the equation of a circle with centre (0, 0), given the radius; and sketch the circle, given the equation in the form x² + y² = r².',
      parentCode: 'CA-ON-MPM2D-AG2',
    },
    {
      code: 'CA-ON-MPM2D.AG.2.5',
      name: 'Solve problems involving slope, length, and midpoint (right bisectors, distance to a line)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving the slope, length, and midpoint of a line segment (e.g., determine the equation of the right bisector of a line segment given endpoint coordinates; determine the distance from a given point to a line whose equation is given, and verify using dynamic geometry software).',
      parentCode: 'CA-ON-MPM2D-AG2',
    },

    {
      code: 'CA-ON-MPM2D-AG3',
      name: 'Using Analytic Geometry to Verify Geometric Properties',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Verify geometric properties of triangles and quadrilaterals, using analytic geometry.',
      parentCode: 'CA-ON-MPM2D-AG',
    },
    {
      code: 'CA-ON-MPM2D.AG.3.1',
      name: 'Investigate properties of geometric figures via dynamic geometry tools or paper folding',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation (e.g., using dynamic geometry software, by paper folding), some characteristics and properties of geometric figures (e.g., medians in a triangle, similar figures constructed on the sides of a right triangle).',
      parentCode: 'CA-ON-MPM2D-AG3',
    },
    {
      code: 'CA-ON-MPM2D.AG.3.2',
      name: 'Verify properties of geometric figures using algebraic techniques and analytic geometry',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Verify, using algebraic techniques and analytic geometry, some characteristics of geometric figures (e.g., verify that two lines are perpendicular given two points on each line; verify by determining side lengths that a triangle is equilateral).',
      parentCode: 'CA-ON-MPM2D-AG3',
    },
    {
      code: 'CA-ON-MPM2D.AG.3.3',
      name: 'Plan and implement multi-step analytic geometry proofs for triangles and quadrilaterals',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Plan and implement a multi-step strategy that uses analytic geometry and algebraic techniques to verify a geometric property (e.g., verify that a triangle midsegment is parallel to the third side and half its length; verify that rectangle diagonals bisect each other).',
      parentCode: 'CA-ON-MPM2D-AG3',
    },

    // -------------------------------------------------------------------------
    // MPM2D Strand 4: Trigonometry
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MPM2D-TR',
      name: 'Trigonometry',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Use knowledge of ratio and proportion to investigate similar triangles and solve similarity problems; solve problems involving right triangles using primary trigonometric ratios and the Pythagorean theorem; solve problems involving acute triangles using the sine law and cosine law.',
      parentCode: 'CA-ON-MPM2D',
    },
    {
      code: 'CA-ON-MPM2D-TR1',
      name: 'Investigating Similarity and Solving Problems Involving Similar Triangles',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Use ratio and proportion to investigate similar triangles and solve problems related to similarity.',
      parentCode: 'CA-ON-MPM2D-TR',
    },
    {
      code: 'CA-ON-MPM2D.TR.1.1',
      name: 'Verify properties of similar triangles (equal angles, proportional sides)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Verify, through investigation (e.g., using dynamic geometry software, concrete materials), the properties of similar triangles (e.g., given similar triangles, verify the equality of corresponding angles and the proportionality of corresponding sides).',
      parentCode: 'CA-ON-MPM2D-TR1',
    },
    {
      code: 'CA-ON-MPM2D.TR.1.2',
      name: 'Describe and compare the concepts of similarity and congruence',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe and compare the concepts of similarity and congruence.',
      parentCode: 'CA-ON-MPM2D-TR1',
    },
    {
      code: 'CA-ON-MPM2D.TR.1.3',
      name: 'Solve realistic problems involving similar triangles (shadows, scale models, surveying)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving similar triangles in realistic situations (e.g., shadows, reflections, scale models, surveying), such as estimating the height of a tree using a metre stick and shadows.',
      parentCode: 'CA-ON-MPM2D-TR1',
    },

    {
      code: 'CA-ON-MPM2D-TR2',
      name: 'Solving Problems Involving the Trigonometry of Right Triangles',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems involving right triangles, using the primary trigonometric ratios and the Pythagorean theorem.',
      parentCode: 'CA-ON-MPM2D-TR',
    },
    {
      code: 'CA-ON-MPM2D.TR.2.1',
      name: 'Investigate side ratios in similar right triangles and define sine, cosine, and tangent ratios',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation (e.g., using dynamic geometry software, concrete materials), the relationship between the ratio of two sides in a right triangle and the ratio of the two corresponding sides in a similar right triangle, and define the sine, cosine, and tangent ratios (e.g., sin A = opposite / hypotenuse).',
      parentCode: 'CA-ON-MPM2D-TR2',
    },
    {
      code: 'CA-ON-MPM2D.TR.2.2',
      name: 'Determine sides and angles in right triangles using primary trig ratios and Pythagorean theorem',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the measures of the sides and angles in right triangles, using the primary trigonometric ratios and the Pythagorean theorem.',
      parentCode: 'CA-ON-MPM2D-TR2',
    },
    {
      code: 'CA-ON-MPM2D.TR.2.3',
      name: 'Solve real-life right-triangle problems (surveying, navigation, inaccessible heights)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving the measures of sides and angles in right triangles in real-life applications (e.g., in surveying, in navigating, in determining the height of an inaccessible object around the school), using the primary trigonometric ratios and the Pythagorean theorem.',
      parentCode: 'CA-ON-MPM2D-TR2',
    },

    {
      code: 'CA-ON-MPM2D-TR3',
      name: 'Solving Problems Involving the Trigonometry of Acute Triangles',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems involving acute triangles, using the sine law and the cosine law.',
      parentCode: 'CA-ON-MPM2D-TR',
    },
    {
      code: 'CA-ON-MPM2D.TR.3.1',
      name: 'Explore the development of the sine law within acute triangles',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explore the development of the sine law within acute triangles (e.g., use dynamic geometry software to verify that side lengths are proportional to the sines of opposite angles; follow the algebraic development and identify the application of solving systems of equations).',
      parentCode: 'CA-ON-MPM2D-TR3',
    },
    {
      code: 'CA-ON-MPM2D.TR.3.2',
      name: 'Explore the development of the cosine law and its relation to the Pythagorean theorem',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Explore the development of the cosine law within acute triangles (e.g., use dynamic geometry software to verify the cosine law; follow the algebraic development and identify its relationship to the Pythagorean theorem and the cosine ratio).',
      parentCode: 'CA-ON-MPM2D-TR3',
    },
    {
      code: 'CA-ON-MPM2D.TR.3.3',
      name: 'Determine sides and angles in acute triangles using the sine law and cosine law',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the measures of sides and angles in acute triangles, using the sine law and the cosine law, and verify results using dynamic geometry software.',
      parentCode: 'CA-ON-MPM2D-TR3',
    },
    {
      code: 'CA-ON-MPM2D.TR.3.4',
      name: 'Solve multi-step problems involving sides and angles in acute triangles',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving the measures of sides and angles in acute triangles.',
      parentCode: 'CA-ON-MPM2D-TR3',
    },

    // =========================================================================
    // COURSE 2: Foundations of Mathematics, Grade 10, Applied (MFM2P)
    // =========================================================================
    {
      code: 'CA-ON-MFM2P',
      name: 'Foundations of Mathematics, Grade 10, Applied (MFM2P)',
      nodeType: 'course',
      gradeLevel: 'Grade 10',
      gradeNumber: 10,
      courseCode: 'MFM2P',
      educationStage: 'secondary',
      description:
        'This course enables students to consolidate their understanding of linear relations and extend their problem-solving and algebraic skills through investigation, the effective use of technology, and hands-on activities. Students will develop and graph equations in analytic geometry; solve and apply linear systems, using real-life examples; and explore and interpret graphs of quadratic relations. Students will investigate similar triangles, the trigonometry of right triangles, and the measurement of three-dimensional figures. Students will consolidate their mathematical skills as they solve problems and communicate their thinking. Prerequisite: Foundations of Mathematics, Grade 9, Applied (MFM1P / MTH1W).',
      parentCode: 'CA-ON-MATH-GR10',
    },

    // -------------------------------------------------------------------------
    // MFM2P Strand 1: Mathematical Process Expectations
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MFM2P-MP',
      name: 'Mathematical Process Expectations',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'The mathematical processes are to be integrated into student learning in all areas of Foundations of Mathematics, Grade 10, Applied (MFM2P).',
      parentCode: 'CA-ON-MFM2P',
    },
    {
      code: 'CA-ON-MFM2P-MP1',
      name: 'Mathematical Processes',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Core mathematical thinking, reasoning, tool selection, connecting, representing, and communication expectations applied across all strands of MFM2P.',
      parentCode: 'CA-ON-MFM2P-MP',
    },
    {
      code: 'CA-ON-MFM2P.MP.1',
      name: 'Problem Solving: develop, select, apply, and compare problem-solving strategies',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop, select, apply, and compare a variety of problem-solving strategies as students pose and solve problems and conduct investigations, to help deepen their mathematical understanding.',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.2',
      name: 'Reasoning and Proving: make conjectures, use counter-examples, and justify conclusions',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Develop and apply reasoning skills (e.g., recognition of relationships, generalization through inductive reasoning, use of counter-examples) to make mathematical conjectures, assess conjectures, justify conclusions, and plan and construct organized mathematical arguments.',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.3',
      name: 'Reflecting: monitor thinking, assess strategies, and verify reasonableness of results',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Demonstrate reflecting on and monitoring thinking to clarify understanding when completing an investigation or solving a problem (e.g., assessing effectiveness of strategies, proposing alternative approaches, judging reasonableness of results, verifying solutions).',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.4',
      name: 'Selecting Tools and Computational Strategies: choose concrete, visual, and electronic tools',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Select and use a variety of concrete, visual, and electronic learning tools and appropriate computational strategies to investigate mathematical ideas and solve problems.',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.5',
      name: 'Connecting: relate concepts across mathematics and real-world contexts',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Make connections among mathematical concepts and procedures, and relate mathematical ideas to situations or phenomena drawn from other contexts (e.g., other curriculum areas, daily life, current events, art and culture, sports).',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.6',
      name: 'Representing: create, compare, and apply multiple mathematical representations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Create a variety of representations of mathematical ideas (e.g., numeric, geometric, algebraic, graphical, pictorial representations; onscreen dynamic representations), connect and compare them, and select and apply appropriate representations to solve problems.',
      parentCode: 'CA-ON-MFM2P-MP1',
    },
    {
      code: 'CA-ON-MFM2P.MP.7',
      name: 'Communicating: express mathematical thinking orally, visually, and in writing',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Communicate mathematical thinking orally, visually, and in writing, using mathematical vocabulary and a variety of appropriate representations, and observing mathematical conventions.',
      parentCode: 'CA-ON-MFM2P-MP1',
    },

    // -------------------------------------------------------------------------
    // MFM2P Strand 2: Measurement and Trigonometry
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MFM2P-MT',
      name: 'Measurement and Trigonometry',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Use knowledge of ratio and proportion to investigate similar triangles and solve similarity problems; solve problems involving right triangles using primary trigonometric ratios and the Pythagorean theorem; solve problems involving surface areas and volumes of three-dimensional figures using imperial and metric measurement systems.',
      parentCode: 'CA-ON-MFM2P',
    },
    {
      code: 'CA-ON-MFM2P-MT1',
      name: 'Solving Problems Involving Similar Triangles',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Investigate similar triangles and solve proportional problems related to similarity.',
      parentCode: 'CA-ON-MFM2P-MT',
    },
    {
      code: 'CA-ON-MFM2P.MT.1.1',
      name: 'Verify properties of similar triangles (equal angles, proportional sides)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Verify, through investigation (e.g., using dynamic geometry software, concrete materials), properties of similar triangles (e.g., given similar triangles, verify the equality of corresponding angles and the proportionality of corresponding sides).',
      parentCode: 'CA-ON-MFM2P-MT1',
    },
    {
      code: 'CA-ON-MFM2P.MT.1.2',
      name: 'Determine lengths of sides of similar triangles using proportional reasoning',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the lengths of sides of similar triangles, using proportional reasoning.',
      parentCode: 'CA-ON-MFM2P-MT1',
    },
    {
      code: 'CA-ON-MFM2P.MT.1.3',
      name: 'Solve realistic problems involving similar triangles (shadows, scale models, surveying)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving similar triangles in realistic situations (e.g., shadows, reflections, scale models, surveying), such as finding a tree height using a metre stick and shadows.',
      parentCode: 'CA-ON-MFM2P-MT1',
    },

    {
      code: 'CA-ON-MFM2P-MT2',
      name: 'Solving Problems Involving the Trigonometry of Right Triangles',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems involving right triangles using primary trigonometric ratios and the Pythagorean theorem, and connect trigonometry to careers.',
      parentCode: 'CA-ON-MFM2P-MT',
    },
    {
      code: 'CA-ON-MFM2P.MT.2.1',
      name: 'Investigate side ratios in similar right triangles and define sine, cosine, and tangent ratios',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation (e.g., using dynamic geometry software, concrete materials), the relationship between the ratio of two sides in a right triangle and the ratio of the two corresponding sides in a similar right triangle, and define the sine, cosine, and tangent ratios (e.g., sin A = opposite / hypotenuse).',
      parentCode: 'CA-ON-MFM2P-MT2',
    },
    {
      code: 'CA-ON-MFM2P.MT.2.2',
      name: 'Determine sides and angles in right triangles using primary trig ratios and Pythagorean theorem',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the measures of the sides and angles in right triangles, using the primary trigonometric ratios and the Pythagorean theorem.',
      parentCode: 'CA-ON-MFM2P-MT2',
    },
    {
      code: 'CA-ON-MFM2P.MT.2.3',
      name: 'Solve real-life right-triangle problems (surveying, navigation, clinometer heights)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving the measures of sides and angles in right triangles in real-life applications (e.g., surveying, navigation, determining inaccessible heights using clinometer angles of elevation and tangent ratios).',
      parentCode: 'CA-ON-MFM2P-MT2',
    },
    {
      code: 'CA-ON-MFM2P.MT.2.4',
      name: 'Describe the application of trigonometry in an occupation',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Describe, through participation in an activity, the application of trigonometry in an occupation (e.g., research trigonometry in astronomy, interview a surveyor on distance calculations, or observe how a carpenter applies trigonometry).',
      parentCode: 'CA-ON-MFM2P-MT2',
    },

    {
      code: 'CA-ON-MFM2P-MT3',
      name: 'Solving Problems Involving Surface Area and Volume, Using the Imperial and Metric Systems',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve problems involving surface areas and volumes of three-dimensional figures, and convert within and between imperial and metric measurement systems.',
      parentCode: 'CA-ON-MFM2P-MT',
    },
    {
      code: 'CA-ON-MFM2P.MT.3.1',
      name: 'Use the imperial system when solving practical measurement problems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Use the imperial system when solving measurement problems (e.g., problems involving dimensions of lumber, areas of carpets, and volumes of soil or concrete).',
      parentCode: 'CA-ON-MFM2P-MT3',
    },
    {
      code: 'CA-ON-MFM2P.MT.3.2',
      name: 'Perform everyday conversions between and within imperial and metric systems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Perform everyday conversions between the imperial system and the metric system (e.g., millilitres to cups, centimetres to inches) and within these systems (e.g., cubic metres to cubic centimetres, square feet to square yards), as necessary to solve measurement problems.',
      parentCode: 'CA-ON-MFM2P-MT3',
    },
    {
      code: 'CA-ON-MFM2P.MT.3.3',
      name: 'Determine the surface area relationship of a pyramid using nets',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation, the relationship for calculating the surface area of a pyramid (e.g., use the net of a square-based pyramid to see that surface area equals the square base area plus four congruent triangles).',
      parentCode: 'CA-ON-MFM2P-MT3',
    },
    {
      code: 'CA-ON-MFM2P.MT.3.4',
      name: 'Solve surface area and volume problems for prisms, pyramids, cylinders, cones, and spheres',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving the surface areas of prisms, pyramids, and cylinders, and the volumes of prisms, pyramids, cylinders, cones, and spheres, including problems involving combinations of these figures, using the metric or imperial system.',
      parentCode: 'CA-ON-MFM2P-MT3',
    },

    // -------------------------------------------------------------------------
    // MFM2P Strand 3: Modelling Linear Relations
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MFM2P-LR',
      name: 'Modelling Linear Relations',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Manipulate and solve algebraic equations as needed to solve problems; graph a line and write the equation of a line from given information; solve systems of two linear equations and solve related realistic problems.',
      parentCode: 'CA-ON-MFM2P',
    },
    {
      code: 'CA-ON-MFM2P-LR1',
      name: 'Manipulating and Solving Algebraic Equations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Manipulate and solve first-degree algebraic equations and formulas.',
      parentCode: 'CA-ON-MFM2P-LR',
    },
    {
      code: 'CA-ON-MFM2P.LR.1.1',
      name: 'Solve first-degree one-variable equations including fractional coefficients',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve first-degree equations involving one variable, including equations with fractional coefficients (e.g., using the balance analogy, computer algebra systems, paper and pencil).',
      parentCode: 'CA-ON-MFM2P-LR1',
    },
    {
      code: 'CA-ON-MFM2P.LR.1.2',
      name: 'Determine the value of a first-degree variable using formulas',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the value of a variable in the first degree, using a formula (i.e., by isolating the variable and then substituting known values; or by substituting known values and solving), in analytic geometry and measurement.',
      parentCode: 'CA-ON-MFM2P-LR1',
    },
    {
      code: 'CA-ON-MFM2P.LR.1.3',
      name: 'Convert linear equations from standard form Ax + By + C = 0 to y = mx + b',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Express the equation of a line in the form y = mx + b, given the form Ax + By + C = 0.',
      parentCode: 'CA-ON-MFM2P-LR1',
    },

    {
      code: 'CA-ON-MFM2P-LR2',
      name: 'Graphing and Writing Equations of Lines',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Graph a line and write the equation of a line from given information.',
      parentCode: 'CA-ON-MFM2P-LR',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.1',
      name: 'Connect rate of change of a linear relation to slope (m = rise / run)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Connect the rate of change of a linear relation to the slope of the line, and define the slope as the ratio m = rise / run.',
      parentCode: 'CA-ON-MFM2P-LR2',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.2',
      name: 'Identify y = mx + b and recognize special lines x = a and y = b',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify, through investigation, y = mx + b as a common form for the equation of a straight line, and identify the special cases x = a and y = b.',
      parentCode: 'CA-ON-MFM2P-LR2',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.3',
      name: 'Identify geometric significance of m and b in y = mx + b with technology',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify, through investigation with technology, the geometric significance of m and b in the equation y = mx + b.',
      parentCode: 'CA-ON-MFM2P-LR2',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.4',
      name: 'Identify properties of slopes (direction, sign, steepness, parallelism)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify, through investigation, properties of the slopes of lines and line segments (e.g., direction, positive or negative rate of change, steepness, parallelism), using graphing technology where appropriate.',
      parentCode: 'CA-ON-MFM2P-LR2',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.5',
      name: 'Graph lines by hand using slope and y-intercept or x- and y-intercepts',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Graph lines by hand, using a variety of techniques (e.g., graph y = 2/3x - 4 using y-intercept and slope; graph 2x + 3y = 6 using x- and y-intercepts).',
      parentCode: 'CA-ON-MFM2P-LR2',
    },
    {
      code: 'CA-ON-MFM2P.LR.2.6',
      name: 'Determine the equation of a line from graph, slope & y-intercept, point, or two points',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine the equation of a line, given its graph, the slope and y-intercept, the slope and a point on the line, or two points on the line.',
      parentCode: 'CA-ON-MFM2P-LR2',
    },

    {
      code: 'CA-ON-MFM2P-LR3',
      name: 'Solving and Interpreting Systems of Linear Equations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve systems of two linear equations graphically and algebraically, and interpret realistic applications.',
      parentCode: 'CA-ON-MFM2P-LR',
    },
    {
      code: 'CA-ON-MFM2P.LR.3.1',
      name: 'Determine graphically the point of intersection of two linear relations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine graphically the point of intersection of two linear relations (e.g., using graph paper or graphing technology) and verify the solution.',
      parentCode: 'CA-ON-MFM2P-LR3',
    },
    {
      code: 'CA-ON-MFM2P.LR.3.2',
      name: 'Solve integral-coefficient two-variable linear systems by substitution or elimination',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve systems of two linear equations involving two variables with integral coefficients, using the algebraic method of substitution or elimination, and verify algebraically and graphically.',
      parentCode: 'CA-ON-MFM2P-LR3',
    },
    {
      code: 'CA-ON-MFM2P.LR.3.3',
      name: 'Solve and interpret realistic problems modeled by linear systems',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems that arise from realistic situations described in words or represented by given linear systems of two equations involving two variables, by choosing an appropriate algebraic or graphical method and interpreting the point of intersection.',
      parentCode: 'CA-ON-MFM2P-LR3',
    },

    // -------------------------------------------------------------------------
    // MFM2P Strand 4: Quadratic Relations of the Form y = ax² + bx + c
    // -------------------------------------------------------------------------
    {
      code: 'CA-ON-MFM2P-QR',
      name: 'Quadratic Relations of the Form y = ax² + bx + c',
      nodeType: 'strand',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectations: Manipulate algebraic expressions as needed to understand quadratic relations; identify characteristics of quadratic relations; solve problems by interpreting graphs of quadratic relations.',
      parentCode: 'CA-ON-MFM2P',
    },
    {
      code: 'CA-ON-MFM2P-QR1',
      name: 'Manipulating Quadratic Expressions',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Expand, simplify, and factor second-degree algebraic expressions.',
      parentCode: 'CA-ON-MFM2P-QR',
    },
    {
      code: 'CA-ON-MFM2P.QR.1.1',
      name: 'Expand and simplify products of two binomials and squares of binomials',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Expand and simplify second-degree polynomial expressions involving one variable that consist of the product of two binomials [e.g., (2x + 3)(x + 4)] or the square of a binomial [e.g., (x + 3)²], using a variety of tools and strategies.',
      parentCode: 'CA-ON-MFM2P-QR1',
    },
    {
      code: 'CA-ON-MFM2P.QR.1.2',
      name: 'Factor binomials and trinomials of degree up to two using common factors',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Factor binomials (e.g., 4x² + 8x) and trinomials (e.g., 3x² + 9x - 15) involving one variable up to degree two, by determining a common factor using a variety of tools and strategies.',
      parentCode: 'CA-ON-MFM2P-QR1',
    },
    {
      code: 'CA-ON-MFM2P.QR.1.3',
      name: 'Factor simple trinomials of the form x² + bx + c',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Factor simple trinomials of the form x² + bx + c (e.g., x² + 7x + 10, x² + 2x - 8), using a variety of tools (e.g., algebra tiles, computer algebra systems, paper and pencil) and strategies.',
      parentCode: 'CA-ON-MFM2P-QR1',
    },
    {
      code: 'CA-ON-MFM2P.QR.1.4',
      name: 'Factor differences of squares of the form x² - a²',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Factor the difference of squares of the form x² - a² (e.g., x² - 16).',
      parentCode: 'CA-ON-MFM2P-QR1',
    },

    {
      code: 'CA-ON-MFM2P-QR2',
      name: 'Identifying Characteristics of Quadratic Relations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Identify graphical, tabular, and algebraic characteristics of quadratic relations.',
      parentCode: 'CA-ON-MFM2P-QR',
    },
    {
      code: 'CA-ON-MFM2P.QR.2.1',
      name: 'Collect quadratic data, graph it, and draw a curve of best fit',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Collect data that can be represented as a quadratic relation, from experiments using appropriate equipment and technology or from secondary sources; graph the data and draw a curve of best fit, with or without technology.',
      parentCode: 'CA-ON-MFM2P-QR2',
    },
    {
      code: 'CA-ON-MFM2P.QR.2.2',
      name: 'Verify that y = ax² + bx + c graphs as a parabola with constant second differences',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Determine, through investigation using technology, that a quadratic relation of the form y = ax² + bx + c (a != 0) can be graphically represented as a parabola, and determine that the table of values yields a constant second difference.',
      parentCode: 'CA-ON-MFM2P-QR2',
    },
    {
      code: 'CA-ON-MFM2P.QR.2.3',
      name: 'Identify key features of a parabola (axis of symmetry, vertex, y-intercept, zeros, max/min)',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Identify the key features of a graph of a parabola (i.e., equation of axis of symmetry, coordinates of vertex, y-intercept, zeros, and maximum or minimum value), using a given graph or a graph generated with technology, and describe them with appropriate terminology.',
      parentCode: 'CA-ON-MFM2P-QR2',
    },
    {
      code: 'CA-ON-MFM2P.QR.2.4',
      name: 'Compare standard form y = x² + bx + c and factored form y = (x - r)(x - s) graphically',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Compare, through investigation using technology, the graphical representations of a quadratic relation in the form y = x² + bx + c and the same relation in the factored form y = (x - r)(x - s), and describe the connections between each algebraic form and key graph features.',
      parentCode: 'CA-ON-MFM2P-QR2',
    },

    {
      code: 'CA-ON-MFM2P-QR3',
      name: 'Solving Problems by Interpreting Graphs of Quadratic Relations',
      nodeType: 'topic',
      gradeLevel: 'Grade 10',
      description:
        'Overall Expectation: Solve mathematical and experimental problems by interpreting graphs of quadratic relations.',
      parentCode: 'CA-ON-MFM2P-QR',
    },
    {
      code: 'CA-ON-MFM2P.QR.3.1',
      name: 'Solve problems by interpreting graphs generated from quadratic equations',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems involving a quadratic relation by interpreting a given graph or a graph generated with technology from its equation (e.g., determining maximum ball height, landing time, and time interval above a threshold height).',
      parentCode: 'CA-ON-MFM2P-QR3',
    },
    {
      code: 'CA-ON-MFM2P.QR.3.2',
      name: 'Solve problems by interpreting key features of graphs from experimental quadratic data',
      nodeType: 'learning_objective',
      gradeLevel: 'Grade 10',
      description:
        'Solve problems by interpreting the significance of the key features of graphs obtained by collecting experimental data involving quadratic relations (e.g., distance-time graphs of a can rolling up and back down a ramp, interpreting vertex and intercepts).',
      parentCode: 'CA-ON-MFM2P-QR3',
    },
  ],
};
