import type { ApplicationProgram, MaterialDocument } from '../types';

export const SEED_PROGRAMS: ApplicationProgram[] = [
  {
    id: 'prog-eth',
    university: 'ETH Zürich',
    programName: 'MSc Data Science',
    programNameZh: '数据科学理学硕士',
    country: '瑞士',
    degree: '硕士',
    intake: '2027 Fall',
    round: '国际生首轮',
    deadlineIso: '2026-12-15T23:59:00+01:00',
    timezone: 'CET (UTC+1)',
    deadlineNote: '需签证国际申请者截止日',
    officialUrl: 'https://ethz.ch/en/studies/master/degree-programmes/engineering-sciences/data-science.html',
    sourceSite: 'ETH Zürich 官网',
    tuition: 'CHF 730 / 学期（国际生调整请以官网为准）',
    duration: '2 年',
    languageReq: 'IELTS 7.0 / TOEFL 100',
    submitted: false,
    checklist: [
      {
        id: 'chk-eth-ps',
        title: 'Personal Statement / Motivation Letter',
        type: 'ps',
        required: true,
        status: 'review',
        dueDate: '2026-12-11',
        linkedDocId: 'doc-ps-eth',
        note: '重点复核第二段提到的课程分数与末段项目名称。',
        wordLimit: '1–2 页（约 800–1000 词）',
        subChecks: [
          { id: 'sc-1', label: '核对院校与项目官方全称（无模板残留）', checked: false },
          { id: 'sc-2', label: '核对实习/科研起止年月与 CV 完全一致', checked: false },
          { id: 'sc-3', label: '核对提及的 GPA 与单科成绩与成绩单一致', checked: false },
          { id: 'sc-4', label: '导出 PDF 无乱码且页数符合要求', checked: true },
        ],
      },
      {
        id: 'chk-eth-cv',
        title: 'Curriculum Vitae (CV)',
        type: 'cv',
        required: true,
        status: 'review',
        dueDate: '2026-12-10',
        linkedDocId: 'doc-cv-main',
        note: '确认总 GPA 计算口径是否与官方成绩单一致。',
        wordLimit: '最多 2 页',
        subChecks: [
          { id: 'sc-5', label: '教育背景日期与成绩单一致', checked: true },
          { id: 'sc-6', label: '总 GPA / 百分制均分与成绩单一致', checked: false },
          { id: 'sc-7', label: '实习与科研时间线无重叠冲突', checked: true },
        ],
      },
      {
        id: 'chk-eth-tr',
        title: '官方中英文成绩单（含学分说明）',
        type: 'transcript',
        required: true,
        status: 'ready',
        dueDate: '2026-12-09',
        linkedDocId: 'doc-transcript-main',
        note: '教务处盖章 PDF 已获取，需附评分标准说明页。',
        subChecks: [
          { id: 'sc-8', label: '包含截至大三下全部已修课程', checked: true },
          { id: 'sc-9', label: '附官方 GPA 换算与学分体系说明', checked: true },
        ],
      },
      {
        id: 'chk-eth-lor',
        title: '学术推荐信（2 封）',
        type: 'lor',
        required: true,
        status: 'draft',
        dueDate: '2026-12-13',
        note: 'Prof. Lin 已提交；Dr. Chen 预计 12 月 12 日前上传。',
        subChecks: [
          { id: 'sc-10', label: '网申系统已发送推荐人邀请链接', checked: true },
          { id: 'sc-11', label: '确认 2 位推荐人全部完成上传', checked: false },
        ],
      },
      {
        id: 'chk-eth-lang',
        title: 'TOEFL / IELTS 官方成绩报告',
        type: 'other',
        required: true,
        status: 'ready',
        dueDate: '2026-12-12',
        note: 'TOEFL 108 (R29 L28 S24 W27)，已安排 ETS 送分。',
        subChecks: [
          { id: 'sc-12', label: 'ETS 官方送分机构代码核对无误', checked: true },
        ],
      },
    ],
  },
  {
    id: 'prog-icl',
    university: 'Imperial College London',
    programName: 'MSc Computing',
    programNameZh: '计算机理学硕士',
    country: '英国',
    degree: '硕士',
    intake: '2027 Fall',
    round: 'Round 2',
    deadlineIso: '2027-01-14T23:59:00+00:00',
    timezone: 'GMT (UTC+0)',
    deadlineNote: '分轮审核，满位可能提前关闭',
    officialUrl: 'https://www.imperial.ac.uk/study/courses/postgraduate-taught/computing/',
    sourceSite: 'Imperial 官网',
    tuition: '£43,800 / 年',
    duration: '1 年',
    languageReq: 'IELTS 7.0 (单项 6.5)',
    submitted: false,
    checklist: [
      {
        id: 'chk-icl-ps',
        title: 'Personal Statement (ICL 定制版)',
        type: 'ps',
        required: true,
        status: 'draft',
        dueDate: '2027-01-06',
        linkedDocId: 'doc-ps-icl',
        note: '需突出系统工程与离散数学背景，替换 ETH 课程名称。',
        wordLimit: '约 1000 词 / 2 页内',
        subChecks: [
          { id: 'sc-13', label: '项目名称为 MSc Computing（非 AI 方向）', checked: false },
          { id: 'sc-14', label: '与 CV 中的实习日期逐条核对', checked: false },
        ],
      },
      {
        id: 'chk-icl-cv',
        title: 'Curriculum Vitae (CV)',
        type: 'cv',
        required: true,
        status: 'ready',
        dueDate: '2027-01-05',
        linkedDocId: 'doc-cv-main',
        note: '沿用主版本 CV，微调项目技术栈排序。',
        subChecks: [
          { id: 'sc-15', label: '核对 GPA 与英制学位换算标注', checked: true },
        ],
      },
      {
        id: 'chk-icl-tr',
        title: '官方中英文成绩单',
        type: 'transcript',
        required: true,
        status: 'ready',
        dueDate: '2027-01-05',
        linkedDocId: 'doc-transcript-main',
        note: '使用最新盖章件。',
        subChecks: [],
      },
      {
        id: 'chk-icl-lor',
        title: '推荐信（2 封，至少 1 封学术）',
        type: 'lor',
        required: true,
        status: 'todo',
        dueDate: '2027-01-10',
        note: '待网申填写完毕后触发推荐人邮箱。',
        subChecks: [],
      },
    ],
  },
  {
    id: 'prog-cmu',
    university: 'Carnegie Mellon University',
    programName: 'MS in Machine Learning',
    programNameZh: '机器学习理学硕士',
    country: '美国',
    degree: '硕士',
    intake: '2027 Fall',
    round: 'Final Deadline',
    deadlineIso: '2026-12-10T15:00:00-05:00',
    timezone: 'EST (UTC-5)',
    deadlineNote: '美东下午 3:00 准时关闭，务必提前 24 小时提交',
    officialUrl: 'https://www.ml.cmu.edu/academics/primary-ms-machine-learning-masters.html',
    sourceSite: 'CMU SCS 官网',
    tuition: '$59,800 / 年',
    duration: '1.5–2 年',
    languageReq: 'TOEFL 100+ / IELTS 7.5',
    submitted: false,
    checklist: [
      {
        id: 'chk-cmu-sop',
        title: 'Statement of Purpose',
        type: 'ps',
        required: true,
        status: 'review',
        dueDate: '2026-12-09',
        linkedDocId: 'doc-ps-eth',
        note: '确认导师名单与论文引用格式。',
        wordLimit: '1–2 页单倍行距',
        subChecks: [
          { id: 'sc-16', label: '确认提及 2-3 位 ML Dept 教授研究方向', checked: true },
          { id: 'sc-17', label: '终稿语法与拼写检查', checked: false },
        ],
      },
      {
        id: 'chk-cmu-cv',
        title: 'Academic CV',
        type: 'cv',
        required: true,
        status: 'ready',
        dueDate: '2026-12-08',
        linkedDocId: 'doc-cv-main',
        note: '已补充 GitHub 与 ArXiv 预印本链接。',
        subChecks: [],
      },
      {
        id: 'chk-cmu-tr',
        title: 'Unofficial Transcript PDF',
        type: 'transcript',
        required: true,
        status: 'ready',
        dueDate: '2026-12-08',
        linkedDocId: 'doc-transcript-main',
        note: '初审上传电子扫描件即可。',
        subChecks: [],
      },
      {
        id: 'chk-cmu-lor',
        title: '推荐信（3 封）',
        type: 'lor',
        required: true,
        status: 'ready',
        dueDate: '2026-12-09',
        note: '3 位推荐人均已确认上传完毕。',
        subChecks: [],
      },
    ],
  },
  {
    id: 'prog-nus',
    university: 'National University of Singapore',
    programName: 'MSc in Computer Science',
    programNameZh: '计算机科学理学硕士',
    country: '新加坡',
    degree: '硕士',
    intake: '2027 Fall',
    round: 'Regular Intake',
    deadlineIso: '2027-01-31T23:59:00+08:00',
    timezone: 'SGT (UTC+8)',
    deadlineNote: '新加坡时间午夜截止',
    officialUrl: 'https://www.comp.nus.edu.sg/programmes/pg/mcs/',
    sourceSite: 'NUS SoC 官网',
    tuition: 'SGD 58,000',
    duration: '1.5 年',
    languageReq: 'TOEFL 90 / IELTS 6.0',
    submitted: false,
    checklist: [
      {
        id: 'chk-nus-ps',
        title: 'Personal Statement',
        type: 'ps',
        required: false,
        status: 'todo',
        dueDate: '2027-01-20',
        note: '建议提交以补充科研与竞赛亮点。',
        subChecks: [],
      },
      {
        id: 'chk-nus-cv',
        title: 'Resume / CV',
        type: 'cv',
        required: true,
        status: 'ready',
        dueDate: '2027-01-18',
        linkedDocId: 'doc-cv-main',
        note: '已就绪。',
        subChecks: [],
      },
      {
        id: 'chk-nus-tr',
        title: '官方成绩单与在读证明',
        type: 'transcript',
        required: true,
        status: 'draft',
        dueDate: '2027-01-18',
        linkedDocId: 'doc-transcript-main',
        note: '需补办英文在读证明。',
        subChecks: [],
      },
    ],
  },
  {
    id: 'prog-hku',
    university: 'The University of Hong Kong',
    programName: 'MSc in Computer Science',
    programNameZh: '计算机科学理学硕士',
    country: '中国香港',
    degree: '硕士',
    intake: '2027 Fall',
    round: 'Main Round',
    deadlineIso: '2027-02-26T12:00:00+08:00',
    timezone: 'HKT (UTC+8)',
    deadlineNote: '港大主轮中午 12:00 截止',
    officialUrl: 'https://www.msc-cs.hku.hk/',
    sourceSite: 'HKU CS 官网',
    tuition: 'HKD 288,000',
    duration: '1 年',
    languageReq: 'IELTS 6.0 (5.5) / TOEFL 80',
    submitted: true,
    checklist: [
      {
        id: 'chk-hku-ps',
        title: 'Personal Statement',
        type: 'ps',
        required: true,
        status: 'submitted',
        dueDate: '2026-12-01',
        note: '已随网申提交。',
        subChecks: [],
      },
      {
        id: 'chk-hku-cv',
        title: 'CV',
        type: 'cv',
        required: true,
        status: 'submitted',
        dueDate: '2026-12-01',
        linkedDocId: 'doc-cv-main',
        note: '已提交。',
        subChecks: [],
      },
      {
        id: 'chk-hku-tr',
        title: '官方成绩单',
        type: 'transcript',
        required: true,
        status: 'submitted',
        dueDate: '2026-12-01',
        linkedDocId: 'doc-transcript-main',
        note: '已提交。',
        subChecks: [],
      },
    ],
  },
];

export const SEED_DOCUMENTS: MaterialDocument[] = [
  {
    id: 'doc-ps-eth',
    programId: 'prog-eth',
    type: 'ps',
    title: 'Personal Statement — ETH Zürich (草稿 v3)',
    version: 'v3.2',
    updatedAt: '2026-12-06 21:40',
    content: `Statement of Purpose

I am writing to apply for the MSc Data Science programme at ETH Zürich for the Fall 2027 intake. Currently pursuing a BEng in Computer Science and Technology at Zhejiang University (2023.09 – 2027.06), I have maintained a cumulative GPA of 3.86/4.00 (89.4/100) while focusing on statistical learning and scalable data systems.

My quantitative foundation was built through rigorous undergraduate coursework, including Probability and Statistics (95/100), Linear Algebra II (94/100), Machine Learning (92/100), and Distributed Systems (91/100). These courses motivated me to explore reliability in large-scale tabular representation learning.

During my summer internship as a Machine Learning Engineer Intern at ByteDance AI Lab (2025.06 – 2025.09), I designed a streaming feature-store validator that reduced training-serving skew by 31% across three recommendation pipelines. Earlier, as an Undergraduate Research Assistant at ZJU Vision & Data Lab (2024.09 – 2026.05), I co-authored a workshop paper on robust graph anomaly detection under Dr. Wei Chen.

My long-term goal is to build transparent, statistically grounded ML infrastructure. With its interdisciplinary curriculum across mathematics and computer science, the MSc Artificial Intelligence programme at Imperial College London offers the ideal environment for me to deepen this research.`,
  },
  {
    id: 'doc-cv-main',
    programId: '',
    type: 'cv',
    title: 'Curriculum Vitae — 主版本简历',
    version: 'v4.0',
    updatedAt: '2026-12-06 18:15',
    content: `LIN, Yuchen — Curriculum Vitae
Email: yuchen.lin@zju.edu.cn | GitHub: github.com/yuchenlin-ml

EDUCATION
Zhejiang University, Hangzhou, China
BEng in Computer Science and Technology | 2023.09 – 2027.06
- Cumulative GPA: 3.86/4.00 (Average: 89.4/100, Rank: top 8%)
- Selected Courses: Probability and Statistics (95), Linear Algebra II (94), Machine Learning (89), Distributed Systems (91), Database Systems (93)

EXPERIENCE
ByteDance AI Lab, Shanghai, China
Data Science Intern | 2025.06 – 2025.08
- Built streaming feature-store validator reducing training-serving skew by 31% across 3 recommendation pipelines.
- Optimized Spark ETL jobs in Python and Scala, cutting batch latency by 42%.

ZJU Vision & Data Lab, Hangzhou, China
Undergraduate Research Assistant (Advisor: Dr. Wei Chen) | 2024.09 – 2026.05
- Co-authored NeurIPS workshop submission on robust graph anomaly detection (second author).
- Implemented benchmark suite in PyTorch covering 6 temporal graph datasets.

TEST SCORES
- TOEFL iBT: 108 (Reading 29, Listening 28, Speaking 24, Writing 27) — Taken 2026.08
- GRE General: 329 (Verbal 159, Quant 170, AW 4.0) — Taken 2026.09`,
  },
  {
    id: 'doc-transcript-main',
    programId: '',
    type: 'transcript',
    title: '官方英文成绩单摘录（ZJU 教务处）',
    version: 'Official 2026-11',
    updatedAt: '2026-11-28 10:00',
    content: `ZHEJIANG UNIVERSITY — OFFICIAL ACADEMIC TRANSCRIPT (EXCERPT)
Student: Lin, Yuchen | Major: Computer Science and Technology
Enrollment Period: 2023.09 – 2027.06 (Expected)
Cumulative GPA: 3.82/4.00 | Weighted Average: 89.4/100 | Total Credits: 128.5

COURSE RECORD (SELECTED CORE COURSES)
CS1042  Linear Algebra II                 4.0 cr   Score: 94   Grade: A
MA2018  Probability and Statistics        3.5 cr   Score: 95   Grade: A
CS2205  Data Structures and Algorithms    4.0 cr   Score: 93   Grade: A
CS3011  Database Systems                  3.5 cr   Score: 93   Grade: A
CS3104  Machine Learning                  3.0 cr   Score: 89   Grade: A-
CS3210  Distributed Systems               3.0 cr   Score: 91   Grade: A
CS3312  Operating Systems                 4.0 cr   Score: 90   Grade: A
MA2104  Numerical Optimization            3.0 cr   Score: 88   Grade: A-`,
  },
  {
    id: 'doc-ps-icl',
    programId: 'prog-icl',
    type: 'ps',
    title: 'Personal Statement — Imperial College London (初稿)',
    version: 'v1.1',
    updatedAt: '2026-12-05 15:20',
    content: `Personal Statement — Imperial College London

I am excited to apply for the MSc Computing programme at Imperial College London for entry in Autumn 2027. As a final-year Computer Science and Technology student at Zhejiang University (2023.09 – 2027.06, GPA 3.82/4.00), I am passionate about combining systems engineering with machine learning.

Core modules such as Distributed Systems (91), Operating Systems (90), Database Systems (93), and Machine Learning (89) gave me strong foundations in both software architecture and statistical modelling.

At ByteDance AI Lab (2025.06 – 2025.08), I worked as a Data Science Intern building a streaming feature validator and optimizing Spark ETL jobs to reduce latency by 42%. I look forward to contributing to the vibrant postgraduate community within the Department of Computing at ETH Zürich.`,
  },
];

export const STUDY_ABROAD_PORTALS = [
  {
    name: 'MastersPortal (Studyportals)',
    region: '全球硕士',
    description: '覆盖欧洲、英国、北美及亚太的权威硕士项目检索与截止时间汇总。',
    url: 'https://www.mastersportal.com/',
  },
  {
    name: 'FindAMasters',
    region: '英国 / 欧洲',
    description: '专注英国与爱尔兰硕士项目、学费与奖学金信息查询。',
    url: 'https://www.findamasters.com/',
  },
  {
    name: 'DAAD International Programmes',
    region: '德国',
    description: '德国学术交流中心官方数据库，支持按英文授课与截止日期筛选。',
    url: 'https://www2.daad.de/deutschland/studienangebote/international-programmes/en/',
  },
  {
    name: 'UCAS',
    region: '英国本科/部分硕士',
    description: '英国大学官方统一申请入口与院校课程目录。',
    url: 'https://www.ucas.com/',
  },
  {
    name: 'Common App',
    region: '美国本科',
    description: '北美及全球超 1000 所高校统一网申系统与截止日历。',
    url: 'https://www.commonapp.org/',
  },
  {
    name: 'QS TopUniversities',
    region: '全球排名与项目',
    description: '按学科排名快速定位目标院校官网与录取要求。',
    url: 'https://www.topuniversities.com/',
  },
];
