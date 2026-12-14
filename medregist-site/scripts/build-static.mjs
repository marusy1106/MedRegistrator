import { cp, mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const root = new URL('../', import.meta.url).pathname;
// GitHub Pages serves the three original services at the repository root.
// The standalone build includes the extended catalogue and shares the same theme.
const pages = process.argv.includes('--pages');
const publicRoot = join(root, '..');
const out = pages ? publicRoot : join(root, 'dist');
if (!pages) {
  for (const asset of ['fonts','consultation.webp','equipment.webp','ring.webp','cross.webp','wave.webp','site.css','site.js']) {
    await cp(join(publicRoot,'assets',asset),join(out,'assets',asset),{recursive:true});
  }
}
const origin = 'https://megregist.ru';
export const services = [
  ['registraciya-medicinskih-izdeliy', 'Регистрация медицинских изделий под ключ', 'Оценим изделие, определим порядок регистрации и сопроводим подачу документов.'],
  ['registracionnoe-udostoverenie','Получение регистрационного удостоверения','Проверка готовности комплекта, сопровождение подачи и ответов на запросы экспертизы.'],
  ['vnesenie-izmeneniy','Внесение изменений в регистрационное удостоверение','Анализ изменений, подготовка обоснования и актуализация материалов досье.'],
  ['tehnicheskaya-dokumentaciya','Разработка технической и эксплуатационной документации','Подготовка согласованного описания изделия, требований и правил эксплуатации.'],
  ['tehnicheskie-ispytaniya','Сопровождение технических испытаний','Согласование программы, подготовка образцов и проверка результатов испытаний.'],
  ['toksikologicheskie-issledovaniya','Сопровождение токсикологических исследований','Оценка контакта с организмом, подбор программы исследований и сопровождение лабораторного этапа.'],
  ['klinicheskie-ispytaniya','Сопровождение клинических испытаний','Подготовка материалов и координация исследований по применимому маршруту.'],
  ['registraciya-meditsinskogo-po','Регистрация программного обеспечения как медицинского изделия','Анализ назначения ПО, версий, функций и доказательств безопасности и эффективности.'],
  ['inostrannye-izdeliya','Регистрация медицинских изделий иностранного производства','Работа с документами производителя, переводами, сведениями о заявителе и образцах.'],
  ['registracionnoe-dosye', 'Разработка регистрационного досье', 'Сверим документы производителя с результатами испытаний и соберём комплект для подачи.'],
  ['konsultaciya', 'Консультация по регистрации медицинских изделий', 'Изучим документы, ответим на вопросы и подскажем, с чего начать регистрацию.']
].filter(([slug])=>!pages || ['registraciya-medicinskih-izdeliy','registracionnoe-dosye','konsultaciya'].includes(slug));
if (pages) services[0][1]='Регистрация медицинских изделий';
const faqs = [
  ['Сколько стоит регистрация медицинского изделия?', 'Стоимость зависит от характеристик изделия, маршрута, полноты исходных материалов и необходимости исследований. Индивидуальное предложение готовится после анализа.'],
  ['Сколько времени занимает регистрация?', 'Срок зависит от готовности документации, состава работ и этапов регуляторной процедуры; его можно оценить после анализа изделия.'],
  ['Какие документы необходимы?', 'Состав зависит от изделия и маршрута. Обычно оцениваются материалы производителя, техническая и эксплуатационная документация и доказательные материалы по применимости.'],
  ['Можно ли зарегистрировать медицинское программное обеспечение?', 'Статус программного обеспечения и применимый маршрут определяются после оценки назначения и функций продукта.'],
  ['Какие испытания необходимо пройти?', 'Необходимость и состав исследований зависят от характеристик изделия и выбранного маршрута.'],
  ['Как определить класс риска?', 'Класс потенциального риска определяют с учётом правил классификации и характеристик конкретного изделия.'],
  ['Что делать при отказе в регистрации?', 'Нужно изучить основание решения и определить дальнейшие действия применительно к конкретной ситуации.'],
  ['Как внести изменения в регистрационное удостоверение?', 'Состав действий зависит от характера изменения и применимой процедуры. Сначала оценивают изменение и статус досье.'],
  ['Можно ли зарегистрировать иностранное медицинское изделие?', 'Для изделия иностранного производства важны статус заявителя, документы производителя и выбранный регистрационный маршрут.']
];
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#039;'}[c]));
const href = p => origin + p;
async function put(path, text) { await mkdir(dirname(path), {recursive:true}); await writeFile(path, text); }

export function head(title, desc, path, schema='') { return `<!doctype html><html lang="ru"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="description" content="${esc(desc)}"><meta name="robots" content="index,follow"><link rel="canonical" href="${href(path)}"><meta property="og:type" content="website"><meta property="og:locale" content="ru_RU"><meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${href(path)}"><title>${esc(title)}</title><link rel="icon" href="/favicon.ico" type="image/svg+xml"><link rel="stylesheet" href="/assets/site.css">${schema}</head>`; }
const arrow = `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14m-6-6 6 6-6 6"/></svg>`;
const logo = `<a class="brand" href="/"><svg viewBox="0 0 48 48" aria-hidden="true">
  <g fill="currentColor">${[0,90,180,270].map(n=>`<path transform="rotate(${n} 24 24)" d="M22 22C9 22 2 17 2 3c14 0 20 6 20 19Z"/>`).join('')}</g>
  <path d="M24 10v28M10 24h28" stroke="currentColor" stroke-width="5" stroke-linecap="round"/>
</svg>МедРегист</a>`;
const navigation = `<a href="/#services">Услуги</a><a href="/#process">Этапы</a><a href="/#calculator">Расчёт</a>${pages?'':'<a href="/prices/">Стоимость</a>'}<a href="/#faq">Вопросы</a>`;
export function shell(content, active='/') {
  const homePage = active==='/';
  const contactURL = content.includes('id="contact"')?'#contact':'/#contact';
  return `<body class="${homePage?'home':'inner'}" id="top">
  <a class="skip" href="#content">Перейти к содержанию</a>
  <header class="header wrap"><div class="nav">
    ${logo}
    <button class="menu" data-menu aria-controls="main-nav" aria-expanded="false" aria-label="Меню"><span></span><span></span></button>
    <nav aria-label="Основная навигация" class="navlinks" id="main-nav">${navigation}</nav>
    <a class="button header-cta" href="${contactURL}" data-event="consultation_request">Консультация ${arrow}</a>
  </div></header>
  ${content}
  <footer class="footer"><div class="wrap">
    ${logo}<nav aria-label="Разделы сайта">${navigation}</nav>
    <a href="#top" class="up">Наверх ${arrow}</a>
  </div></footer>
  <script src="/assets/runtime-config.js"></script><script src="/assets/site.js" defer></script></body></html>`;
}

function form(kind='consultation') { return `<form class="lead-form" data-lead-form data-form="${kind}"><label>Имя<input name="name" autocomplete="name" required></label><label>Телефон или e-mail<input name="contact" autocomplete="tel" required></label><label>Наименование изделия или комментарий<textarea name="product_name" required></textarea></label><input class="hp" name="website" tabindex="-1" autocomplete="off" aria-hidden="true"><label class="privacy"><input type="checkbox" name="consent" required>Согласен(на) на обработку контактных данных для ответа на запрос.</label><button class="button" type="submit">Получить консультацию</button><p class="form-status" aria-live="polite"></p></form>`; }
function faq() { return faqs.map(([q,a])=>`<details><summary>${q}</summary><p>${a}</p></details>`).join(''); }
const orgSchema = `<script type="application/ld+json">${JSON.stringify([{'@context':'https://schema.org','@type':'Organization',name:'МедРегист',url:origin},{'@context':'https://schema.org','@type':'WebSite',name:'МедРегист',url:origin,inLanguage:'ru-RU'},{'@context':'https://schema.org','@type':'FAQPage',mainEntity:faqs.map(([q,a])=>({'@type':'Question',name:q,acceptedAnswer:{'@type':'Answer',text:a}}))}])}</script>`;
const steps=['Первичная консультация','Анализ медицинского изделия','Регуляторная стратегия','Подготовка документации','Организация исследований','Формирование досье','Подача и сопровождение экспертизы','Решение регулятора'];
const stepCards=steps.map((x,i)=>`<article class="step"><div class="step-no">${String(i+1).padStart(2,'0')}</div><h3>${x}</h3><p>${['Уточняем задачу и исходные данные.','Изучаем назначение изделия и документы производителя.','Выбираем порядок регистрации.','Готовим технические документы и инструкции.','Уточняем, какие исследования понадобятся.','Проверяем комплектность документов перед подачей.','Готовим ответы на запросы экспертов.','При положительном решении вы получите регистрационное удостоверение.'][i]}</p></article>`).join('');
const calc = `<form class="wizard" data-lead-form data-form="calculator" data-wizard><div class="progress"><span></span><span></span><span></span><span></span><span></span></div><div class="wizard-step" data-calculator><label>Наименование медицинского изделия<input name="product_name" required placeholder="Например, диагностический модуль"></label></div><div class="wizard-step" data-calculator><label>Тип медицинского изделия<select name="device_type" required><option value="" disabled selected>Выберите вариант</option><option>Оборудование / аппарат</option><option>Расходный материал</option><option>Программное обеспечение</option><option>Другое</option><option>Не знаю</option></select></label><label>Страна производства<select name="country" required><option value="" disabled selected>Выберите вариант</option><option>Россия</option><option>Другая страна</option><option>Не знаю</option></select></label></div><div class="wizard-step" data-calculator><label>Класс потенциального риска<select name="risk_class" required><option value="" disabled selected>Выберите вариант</option><option>1</option><option>2а</option><option>2б</option><option>3</option><option>Не знаю</option></select></label><label>Техническая документация<select name="documentation" required><option value="" disabled selected>Выберите вариант</option><option>Есть полный комплект</option><option>Есть частично</option><option>Нет / требуется подготовка</option><option>Не знаю</option></select></label></div><div class="wizard-step" data-calculator><label>Текущий этап регистрации<select name="stage" required><option value="" disabled selected>Выберите вариант</option><option>Идея / разработка</option><option>Подготовка документации</option><option>Испытания</option><option>Подача / экспертиза</option><option>Не знаю</option></select></label><label>Необходимая услуга<select name="service" required><option value="" disabled selected>Выберите вариант</option>${services.map(([,t])=>`<option>${t}</option>`).join('')}<option>Нужна консультация</option><option>Не знаю</option></select></label></div><div class="wizard-step" data-calculator><label>Имя<input name="name" autocomplete="name" required></label><label>Телефон или e-mail<input name="contact" autocomplete="tel" required></label><label>Комментарий<textarea name="comment"></textarea></label><label class="privacy"><input type="checkbox" name="consent" required>Согласен(на) на обработку контактных данных для ответа на запрос.</label></div><div class="wizard-actions"><button class="button ghost small" type="button" data-prev>Назад</button><button class="button small" type="button" data-next>Далее</button><button class="button small" type="submit" data-submit>Передать данные</button></div><p class="form-status" aria-live="polite"></p></form>`;
const contact=`<section class="cta wrap" id="contact"><div class="cta-box">
  <h2>Получить консультацию</h2>
  <p>Расскажите об изделии и укажите, как с вами связаться.</p>
  ${form()}
</div></section>`;
const features=[
 ['Сопровождение<br>под ключ','От первой консультации до решения регулятора'],
 ['Проверка<br>документов','Сверим сведения об изделии и найдём пробелы в досье'],
 ['Индивидуальный<br>расчёт','Учтём этап регистрации и объём предстоящих работ']
];
const serviceNames = {
 'registraciya-medicinskih-izdeliy':'Регистрация изделий',
 'registracionnoe-dosye':'Регистрационное досье',
 'konsultaciya':'Консультация',
 'registracionnoe-udostoverenie':'Получение удостоверения',
 'vnesenie-izmeneniy':'Внесение изменений',
 'tehnicheskaya-dokumentaciya':'Документация',
 'tehnicheskie-ispytaniya':'Технические испытания',
 'toksikologicheskie-issledovaniya':'Токсикология',
 'klinicheskie-ispytaniya':'Клинические испытания',
 'registraciya-meditsinskogo-po':'Медицинское ПО',
 'inostrannye-izdeliya':'Иностранные изделия'
};
const serviceList = services.map(([slug,title,desc],i)=>`
  <article class="service">
    <h3><button type="button" aria-expanded="${!i}" aria-controls="service-${i}">${serviceNames[slug]}<span>${arrow}</span></button></h3>
    <div class="service-info" id="service-${i}" ${i?'hidden':''}>
      <div><h3>${title}</h3><p>${desc}</p>
      <a class="button" href="/services/${slug}/">Подробнее ${arrow}</a></div>
    </div>
  </article>`).join('');
const home = `<main id="content">
  <section class="hero">
    <div class="wrap hero-grid">
      <div class="hero-copy">
        <div class="eyebrow">Экспертное сопровождение</div>
        <h1>Регистрация <br>медицинских <br>изделий в России</h1>
        <p>Поможем подготовить документы, пройти испытания и подать досье в Росздравнадзор.</p>
        <a class="button" href="#calculator" data-event="calculator_start">Рассчитать стоимость ${arrow}</a>
      </div>
      <a class="down" href="#services"><span>${arrow}</span> Наши услуги</a>
    </div>
  </section>
  <div class="features wrap">${features.map(([heading,body])=>`<div><h2>${heading}</h2><p>${body}</p></div>`).join('')}</div>
  <section id="services" class="wrap block">
    <div class="eyebrow">Направления работы</div><h2>Наши услуги</h2>
    <div class="services${pages?'':' extended'}">${serviceList}</div>
  </section>
  <section class="process wrap block" id="process">
    <div class="eyebrow">Порядок работы</div><h2>Этапы регистрации</h2>
    <div class="timeline">${stepCards}</div>
  </section>
  <section class="estimator block" id="calculator"><div class="wrap estimate-grid">
    <div><div class="eyebrow">Предварительная оценка</div><h2>Расчёт стоимости</h2>
    <p class="lead">Укажите характеристики изделия и готовность документов. Специалист оценит объём работ и подготовит индивидуальное предложение.</p></div>
    ${calc}
  </div></section>
  <section class="faq block wrap" id="faq"><div>
    <div><div class="eyebrow">О регистрации</div><h2>Частые вопросы</h2></div>
    <div class="faq-list">${faq()}</div></div></section>
  ${contact}
</main>`;

await put(join(out,'index.html'),head('Регистрация медицинских изделий в России — МедРегист','Комплексное сопровождение регистрации медицинских изделий: от анализа документации до получения регистрационного удостоверения.','/',orgSchema)+shell(home,'/'));
for (const [slug,title,desc] of services) { const path='/services/'+slug+'/'; const schema=`<script type="application/ld+json">${JSON.stringify({'@context':'https://schema.org','@type':'Service',name:title,description:desc,provider:{'@type':'Organization',name:'МедРегист',url:origin}})}</script>`; const body=`<main id="content"><div class="wrap crumbs"><a href="/">Главная</a> / <a href="/#services">Услуги</a> / ${title}</div><section class="page-hero"><div class="wrap"><div class="eyebrow">Услуги</div><h1>${title}</h1><p class="lead">${desc}</p><div class="actions"><a class="button" href="#contact" data-event="consultation_request">Получить консультацию</a><a class="button ghost" href="/#calculator" data-event="calculator_start">Рассчитать стоимость</a></div></div></section><section><div class="wrap content"><h2>Что входит в первичную работу</h2><p>Начинаем с предметного разбора изделия и исходных материалов. Цель — зафиксировать состояние проекта, вопросы для проработки и последовательность следующих действий. Конкретный объём определяется после анализа.</p><h2>Что подготовить для оценки</h2><ul><li>сведения об изделии и его назначении;</li><li>документы производителя и заявителя;</li><li>техническая и эксплуатационная документация;</li><li>доказательные материалы — по применимости.</li></ul><h2>Сроки и стоимость</h2><p>Они зависят от особенностей изделия, исходной готовности материалов и необходимого состава работ. После первичной оценки можно подготовить индивидуальное предложение; фиксированные цены и сроки без анализа не публикуются.</p><div class="related"><b>Полезно:</b> <a href="/services/registraciya-medicinskih-izdeliy/">регистрация медицинских изделий</a> · <a href="/services/registracionnoe-dosye/">регистрационное досье</a></div></div></section>${contact}</main>`; await put(join(out,'services',slug,'index.html'),head(title+' — МедРегист',desc,path,schema)+shell(body,'/services/')); }
const material=`<main id="content"><div class="wrap crumbs"><a href="/">Главная</a> / Полезные материалы</div><section class="page-hero"><div class="wrap"><div class="eyebrow">База знаний</div><h1>Полезные материалы</h1><p class="lead">Собираем понятные ориентиры по теме и указываем первоисточники. Перед практическим применением проверяйте актуальную редакцию документов.</p></div></section><section><div class="wrap content"><p>Актуализировано: 11 декабря 2026</p><h2>Официальные источники</h2><ul><li><a href="https://roszdravnadzor.gov.ru/medproducts/registration" target="_blank" rel="noopener">Росздравнадзор: государственная регистрация медицинских изделий</a>.</li><li><a href="https://roszdravnadzor.gov.ru/medproducts/registrationEAEU" target="_blank" rel="noopener">Росздравнадзор: регистрация в рамках ЕАЭС</a>.</li><li><a href="https://www.consultant.ru/document/cons_doc_LAW_491483/" target="_blank" rel="noopener">Постановление Правительства РФ № 1684</a>.</li><li><a href="https://eec.eaeunion.org/comission/department/deptexreg/meditsinskie-izdeliya/" target="_blank" rel="noopener">ЕЭК: медицинские изделия</a>.</li></ul><h2>Что готовим к публикации</h2><div class="cards"><article class="card"><div class="card-num">01</div><h3>Как зарегистрировать медицинское изделие</h3><p>Маршрут от оценки изделия до подачи документов.</p></article><article class="card"><div class="card-num">02</div><h3>Документы для регистрации</h3><p>Как не смешать материалы разных маршрутов и версий изделия.</p></article><article class="card"><div class="card-num">03</div><h3>Классы потенциального риска</h3><p>Какие данные понадобятся для первичной оценки.</p></article></div><p class="muted-box">Статьи не публикуются массово и автоматически: для каждой нужен автор, проверка актуальности и ссылка на первоисточник.</p></div></section></main>`; await put(join(out,'materials','index.html'),head('Полезные материалы о регистрации медицинских изделий — МедРегист','Официальные источники и базовые ориентиры по регистрации медицинских изделий в России и ЕАЭС.','/materials/')+shell(material,'/materials/'));
const paths=['/',...services.map(([slug])=>'/services/'+slug+'/')]; await put(join(out,'robots.txt'),`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${origin}/sitemap.xml\n`); await put(join(out,'sitemap.xml'),`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths.map(p=>`<url><loc>${href(p)}</loc></url>`).join('\n')}\n</urlset>\n`);
await put(join(out,'favicon.ico'),logo.match(/<svg.*?<\/svg>/s)[0].replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ').replaceAll('currentColor','#216aff'));
console.log('Generated',paths.length,'listed pages in',out);
