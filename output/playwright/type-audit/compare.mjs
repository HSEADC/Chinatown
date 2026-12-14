import {readFileSync as read, writeFileSync as write} from 'node:fs';
const path='output/playwright/type-audit/';
const title="Влипли · Тексты на карточках";
const data=key=>JSON.parse(read(path+key+'.log','utf8').split('\n')[1]);
const sizes={before:data('before'),after:data('after')};
const proposalsData=data('type-review-options');
const groups=[
 ['quick','Главная · короткая карточка','В каталоге и на главной один и тот же заголовок теперь выглядит одинаково. Набор зависит от размера карточки. Обложка остаётся под анонсом.','26 → 28 px','20 px'],
 ['catalog','Статья в каталоге','Обложка стоит над текстом. Заголовок и анонс получили те же интервалы, что на главной. Теги остаются под анонсом.','28 px','18 → 20 px'],
 ['search','Общий поиск','Раздел виден над заголовком. Обложка справа оставляет меньше места для текста. На телефоне у этого заголовка добавилась строка.','28 px','18 → 20 px'],
 ['friend','Друг в каталоге','На телефоне в ряду два портрета. В длинном заголовке появляется ещё одна строка. Во вкладке «Предложения» можно примерить короткий анонс.','28 px','18 → 20 px'],
 ['pick','Подбор по ситуации','Вместо анонса здесь объяснение, чем пригодится материал. Размеры такие же, как в каталоге. У пояснения стало чуть больше воздуха между строками.','28 px','20 px'],
 ['wide','Главная · широкая карточка','В «Идеях на вечер» и в начале «Ещё статей» одна крупная пара размеров. На широком экране обложка слева, на телефоне под текстом.','36,16 → 36 px','24 px'],
 ['double','Статья на две колонки','Обложка слева и крупный заголовок. Анонс вырос с 16 до 18 px и занял четыре строки вместо трёх. До 624 px эта карточка выглядит как обычная статья.','37,44 → 36 px'],
 ['rail','Горизонтальная лента','На главной здесь друзья, под статьёй — другие статьи. Заголовок взят из крупного варианта. Строки стали ровнее по длине.','36 px · трекинг −2,5%','26 → 24 px'],
 ['mini','Больше друзей','Миниатюра на развороте. У неё только портрет и подпись. Оставили прежний размер, чтобы карточки помещались в узкую колонку.','16/24 px','16/24 px'],
 ['banner','Баннер на главной','Сохранились крупный заголовок и лид. Рубрика и формат теперь используют ту же гарнитуру, что подписи на странице материала.','36 px','26 px'],
 ['button','Кнопка с заливкой','Расстояние между буквами выросло на 0,4 px. «Читать больше» стала шире на 6 px и сохранила высоту 40 px. Стрелки и навигация в шапке не менялись.','16/24 px · +2,5%','16/24 px · +2,5%'],
 ['signup','Подписка','У блока свой заголовок и форма. Текст под заголовком теперь совпадает с анонсом крупной карточки.','18 px · интерлиньяж 1,4','18 px · интерлиньяж 1,4']
];
const proposals=[
 ['friend','Сократить анонс в каталоге','Три героя и жанр истории остаются в тексте. На телефоне в описании пять строк вместо девяти. Полный текст можно сохранить на странице и в баннере.','Ряд 540 → 495 px','Ряд 481 → 392 px'],
 ['mixed','Тот же анонс в поиске','В общей выдаче справа остаётся обложка. На телефоне в описании три строки вместо шести. Кегль, заголовок, раздел и теги сохранены.','Карточка 269 → 234 px','Карточка 266 → 199 px'],
 ['double','Оставить один размер анонса','Если в крупной карточке взять 16 px, как в обычной, текст станет короче на строку. Высоту всего ряда по-прежнему определяют соседи.','Анонс 18 → 16 px'],
 ['wide','Уменьшить анонс на главной','На десктопе высота определяется обложкой. На телефоне разница всего 8 px. Здесь я бы сохранил анонс 18 px.','Карточка 246 → 246 px','Карточка 372 → 364 px']
];
const file=(src)=>read(src).toString('base64');
const make=(ideas,width)=>{
 const items=(ideas?proposals:groups).filter(x=>width===1440||x[4]);
 const id=(k)=>'c'+width+(ideas?'p':'s')+k;
 return `<section class="${ideas?'ideas':'current'} w${width}"><nav aria-label="Перейти к сравнению">${items.map(([key,name])=>`<a href="#${id(key)}">${name}</a>`).join('')}</nav>
 ${items.map(([key,name,note,desktop,phone],i)=>{
    const image=(label,version)=>{
      const buffer=read(path+key+'-'+width+'-'+version+'.png');
      const w=buffer.readUInt32BE(16),h=buffer.readUInt32BE(20);
      const stats=sizes[version]?.[width].examplesData[key];
      const option=proposalsData.find(([sample,k])=>sample===width && k===key);
      const measured=stats ? stats[1]+' × '+stats[2]+' px' : 'Высота '+option[version==='idea'?3:2][0]+' px';
      return `<figure><figcaption>${label} <small>${measured}</small></figcaption><img alt="${name}. ${label}" width="${w}" height="${h}" src="data:image/png;base64,${buffer.toString('base64')}"></figure>`;
    };
    return `<article id="${id(key)}"><div><h2><span>${String(i+1).padStart(2,'0')}</span>${name}</h2><b>${width===1440?desktop:phone}</b></div><p>${note}</p>
    <div class="pair">${ideas?image('Сейчас','after')+image('Предложение','idea'):image('Было','before')+image('Сейчас','after')}</div>
    </article>`;
 }).join('')}</section>`
};
const html=`<!DOCTYPE html><html lang="ru"><head><meta charset="UTF-8"><link rel="icon" href="data:,"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<style>
@font-face{font-family:Review;src:url(data:font/woff2;base64,${file('public/assets/fonts/roboto-condensed-cyrillic.woff2')}) format('woff2');font-weight:400 700}
:root{color:#0b0a17;background:#fff;font:18px/1.4 'Arial Narrow',Review,Arial,sans-serif;--line:rgb(11 10 23/.18);--muted:rgb(11 10 23/.72)}
*{box-sizing:border-box}body{margin:0 auto;width:min(100% - 48px,1180px)}header{padding:26px 0 24px}header div,article>div:first-child,.controls,figcaption{display:flex;align-items:baseline;gap:8px 24px;flex-wrap:wrap;justify-content:space-between}
header div,figcaption,small,footer,legend{font-size:15px;letter-spacing:.015em}header div{padding-bottom:14px;border-bottom:1px solid var(--line);text-transform:uppercase}
h1,h2,p,figure{margin:0}h1{font-size:clamp(38px,5.6vw,74px);line-height:1;letter-spacing:-.04em;margin:28px 0 14px}
mark,article b{background:linear-gradient(transparent 25%,#ffe68a 25% 92%,transparent 92%);color:inherit}p{max-width:70ch;text-wrap:pretty}header p{font-size:21px;max-width:69ch}
.controls{position:sticky;z-index:2;top:0;background:#fff;padding:12px 0;border-block:1px solid var(--line);align-items:end}
fieldset{padding:0;border:0;margin:0;display:flex;gap:6px;min-width:0}legend{padding:0 0 6px;color:var(--muted)}
label{display:inline-flex;position:relative;cursor:pointer}input{position:absolute;opacity:0;width:1px;height:1px}label span{display:inline-flex;align-items:center;padding:9px 13px;border:1px solid var(--line);font-size:16px;line-height:24px;font-weight:bold;letter-spacing:.025em;text-transform:uppercase}
input:checked+span{color:white;background:#000}label:hover span{text-decoration:underline}input:focus-visible+span,a:focus-visible{outline:2px solid #0b0a17;outline-offset:3px}
nav{display:flex;gap:8px 22px;flex-wrap:wrap;margin:20px 0 30px;font-size:16px}a{color:inherit;text-underline-offset:3px;text-decoration-color:var(--line)}a:hover{text-decoration-color:currentColor}
article{border-top:1px solid var(--line);padding:30px 0 44px;scroll-margin-top:94px;break-inside:avoid}
h2{font-size:clamp(27px,3vw,38px);letter-spacing:-.025em;line-height:1.125;text-wrap:balance}h2 span{margin-right:16px;font-weight:400;font-size:18px;letter-spacing:0;color:var(--muted);font-variant-numeric:tabular-nums}
article p{margin:12px 0 24px}article b{font-size:19px}
.pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:26px;background:rgb(11 10 23/.03);padding:20px 24px 28px}
figure{min-width:0}figcaption{font-weight:bold;font-size:18px;margin-bottom:16px}small,footer{font-weight:normal;color:var(--muted)}
img{display:block;max-width:100%;height:auto;margin-inline:auto;box-shadow:0 3px 5px rgb(35 32 23/.06)}
body:has(#desktop:checked) .w390,body:has(#mobile:checked) .w1440,body:has(#applied:checked) .ideas,body:has(#proposed:checked) .current{display:none}
footer{padding:18px 0 40px;border-top:1px solid var(--line)}
@media(max-width:720px){body{width:calc(100% - 32px)}.pair{grid-template-columns:100%;padding:14px;gap:24px}.controls{gap:12px}legend{position:absolute;clip-path:inset(50%)}article{scroll-margin-top:140px}label span{padding:8px;font-size:14px}nav{gap:8px 16px}article p{margin-top:8px}}
@media print{.controls,nav{display:none}article{padding:12px 0}.pair{grid-template-columns:repeat(2,minmax(0,1fr))}}
</style></head>
<body><header><div><strong>Влипли</strong><span>Типографика · 14 декабря 2026</span></div>
<h1>Тексты на <mark>карточках</mark></h1>
<p>Сравни один материал до и после правки. Во вкладке «Предложения» можно посмотреть, сколько места сэкономит короткий анонс или меньший кегль.</p></header>
<div class="controls"><fieldset><legend>Что сравнить</legend><label><input id="applied" type="radio" name="mode" checked><span>Было и сейчас</span></label><label><input id="proposed" type="radio" name="mode"><span>Предложения</span></label></fieldset>
<fieldset><legend>Ширина окна</legend><label><input id="desktop" type="radio" name="size" checked><span>1440 px</span></label><label><input id="mobile" type="radio" name="size"><span>390 px</span></label></fieldset></div>
${make(false,1440)}${make(false,390)}${make(true,1440)}${make(true,390)}
<footer>Снимки локальной сборки в Chromium. Размеры элементов в браузере округлены до пикселя. Большие карточки масштабируются по ширине окна. Предложения показаны только здесь.</footer>
<script>document.querySelector('.controls').addEventListener('change',()=>{if(window.scrollY>document.querySelector('header').offsetHeight)window.scrollTo(0,document.querySelector('header').offsetHeight)});</script>
</body></html>`;
write('deliverables/typography-2026-12-14/compare.html',html);
