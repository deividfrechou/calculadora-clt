/*
  SCRIPT.JS: toda a lógica da Calculadora de Férias, 13º e Rescisão.
  Funciona 100% no navegador: nenhum dado sai do computador da pessoa.
  Ordem do arquivo: auxiliares > tabelas de INSS e IR > férias > 13º > rescisão > eventos.
  Valores de INSS e IR são de 2026 e devem ser revisados todo ano.
  O resultado é uma estimativa informativa, sem valor de cálculo oficial.
*/
// FUNÇÕES AUXILIARES
// $(id): atalho para document.getElementById, que busca um elemento da página pelo id.
const $=id=>document.getElementById(id);
// brl(n): formata um número como dinheiro brasileiro, ex.: 1234.5 vira "R$ 1.234,50".
const brl=n=>(isFinite(n)?n:0).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
// num(id): lê um campo numérico da página. Se estiver vazio ou negativo, devolve 0.
const num=id=>Math.max(0,parseFloat($(id).value)||0);
// r2(n): arredonda para 2 casas decimais (centavos).
const r2=n=>Math.round(n*100)/100;

// TABELA DO INSS 2026 (cálculo progressivo)
// Cada faixa do salário paga a sua própria alíquota e soma-se tudo. O limite da última faixa (R$ 8.475,55) é o teto.
// ATUALIZAR TODO ANO: mude os limites e alíquotas no vetor F abaixo.
// inss(b): devolve o desconto de INSS sobre a base b.
function inss(b){
  // Pares [limite da faixa, alíquota]: até 1.621,00 a 7,5%; até 2.902,84 a 9%; até 4.354,27 a 12%; até 8.475,55 a 14%.
  const F=[[1621,.075],[2902.84,.09],[4354.27,.12],[8475.55,.14]];let p=0,t=0;
  for(const [lim,a] of F){if(b>p){t+=(Math.min(b,lim)-p)*a;p=lim}}
  return r2(t);
}
// IMPOSTO DE RENDA NA FONTE 2026
// irrf(renda, inssV, dep): renda = valor tributável bruto; inssV = INSS já calculado; dep = nº de dependentes.
// Passos: 1) abate o maior entre (INSS + dependentes) e o desconto simplificado de R$ 607,20;
// 2) aplica a tabela progressiva; 3) subtrai o redutor da Lei 15.270/2025 (zera o imposto até R$ 5.000 e diminui até R$ 7.350).
// ATUALIZAR quando a lei mudar: valores 607.20, 189.59 (por dependente), 312.89 e 978.62.
function irrf(renda,inssV,dep){
  // Dedução: o que for maior entre o INSS + dependentes e o desconto simplificado.
  const ded=Math.max(inssV+dep*189.59,607.20),b=Math.max(0,renda-ded);
  // Tabela progressiva: alíquota da faixa menos a "parcela a deduzir".
  let i=0;
  if(b>4664.68)i=b*.275-908.73;else if(b>3751.05)i=b*.225-675.49;else if(b>2826.65)i=b*.15-394.16;else if(b>2428.80)i=b*.075-182.16;
  i=Math.max(0,i);
  // Redutor: até R$ 5.000 o imposto é zerado; de R$ 5.000,01 a R$ 7.350 a redução cai conforme a renda sobe.
  let red=0;
  if(renda<=5000)red=312.89;else if(renda<=7350)red=Math.max(0,978.62-0.133145*renda);
  return r2(Math.max(0,i-red));
}
// rows(el, título, lista): desenha o resultado na tela.
// Cada item da lista é [descrição, valor, tipo]. Tipos: "d" desconto, "s" subtotal, "t" total líquido, "i" informação, "h" subtítulo, "e" erro.
function rows(el,title,arr){
  el.innerHTML='<h2>'+title+'</h2>'+arr.map(r=>{
    if(r[2]==='h')return '<div class="sec">'+r[0]+'</div>';
    if(r[2]==='e')return '<div class="err">'+r[0]+'</div>';
    const v=typeof r[1]==='string'?r[1]:(r[2]==='d'?'− ':'')+brl(r[1]);
    return '<div class="row '+(r[2]||'')+'"><span>'+r[0]+'</span><b>'+v+'</b></div>';
  }).join('');
}
// base(): salário + média de extras/comissões. É a base de cálculo de férias, 13º e rescisão.
const base=()=>num('sal')+num('var');

// CÁLCULO DE FÉRIAS
// Direito: 30 dias, ou menos conforme as faltas injustificadas (24, 18, 12 ou nenhum).
// Abono pecuniário: a pessoa pode vender 1/3 das férias; esse valor não paga INSS nem IR.
// O 1/3 constitucional é somado ao valor das férias gozadas.
function ferias(){
  const b=base(),dep=num('dep'),dir=+$('faltas').value;
  if(!dir){rows($('feOut'),'Resultado',[['Com mais de 32 faltas injustificadas, a lei não dá direito a férias neste período.',0,'e']]);return}
  // Dias vendidos (1/3 do direito) e dias que serão realmente gozados.
  const ab=$('abono').checked?dir/3:0,gozo=dir-ab;
  // Valor do dia = base/30. Férias, adicional de 1/3, e o abono com seu próprio 1/3.
  const fer=b/30*gozo,terco=fer/3,abv=b/30*ab,abt=abv/3;
  // Só férias + 1/3 sofrem INSS e IR (o abono é isento).
  const trib=fer+terco,i=inss(trib),ir=irrf(trib,i,dep);
  const bruto=trib+abv+abt;
  const a=[['Férias ('+gozo+' dias)',fer],['Adicional de 1/3',terco]];
  if(ab)a.push(['Abono pecuniário ('+ab+' dias)',abv],['1/3 sobre o abono',abt]);
  a.push(['Total bruto',bruto,'s'],['INSS',i,'d'],['Imposto de Renda',ir,'d'],['Líquido a receber',bruto-i-ir,'t']);
  rows($('feOut'),'Resultado',a);
}

// 13º SALÁRIO
// Monta a lista de meses trabalhados (de 12 a 1) no campo de seleção.
$('meses').innerHTML=Array.from({length:12},(_,i)=>'<option value="'+(12-i)+'">'+(12-i)+(12-i===1?' mês':' meses')+'</option>').join('');
// Total = base/12 × meses. 1ª parcela = metade bruta, sem descontos (até 30/11). 2ª parcela = total − 1ª − INSS − IR (até 20/12).
// INSS e IR do 13º são calculados à parte do salário, sobre o valor total.
function decimo(){
  const b=base(),dep=num('dep'),m=+$('meses').value;
  const tot=b/12*m,i=inss(tot),ir=irrf(tot,i,dep),p1=tot/2;
  rows($('dtOut'),'Resultado',[
    ['13º bruto ('+m+'/12)',tot,'s'],
    ['1ª parcela (até 30/11, sem descontos)',p1],
    ['INSS sobre o total',i,'d'],['Imposto de Renda sobre o total',ir,'d'],
    ['2ª parcela (até 20/12)',tot-p1-i-ir],
    ['Total líquido do ano',tot-i-ir,'t']]);
}

// RESCISÃO: FUNÇÕES DE DATA
// Trabalham em UTC para evitar erros de horário de verão.
// D(texto): converte "AAAA-MM-DD" em milissegundos.
const D=s=>{const p=s.split('-').map(Number);return Date.UTC(p[0],p[1]-1,p[2])};
// dt(ms): converte milissegundos em objeto Date.
const dt=ms=>new Date(ms);
// dim(ano, mês): quantos dias tem o mês.
const dim=(y,m)=>new Date(Date.UTC(y,m+1,0)).getUTCDate();
// addM(data, n): soma n meses a uma data, respeitando meses mais curtos (31/01 + 1 mês = 28/02).
function addM(ms,n){const d=dt(ms),t=d.getUTCMonth()+n,y=d.getUTCFullYear()+Math.floor(t/12),m=((t%12)+12)%12;return Date.UTC(y,m,Math.min(d.getUTCDate(),dim(y,m)))}
// days(a, b): diferença em dias entre duas datas.
const days=(a,b)=>Math.round((b-a)/864e5);
// anos(a, b): anos completos de serviço entre admissão e saída. Define os dias de aviso prévio.
function anos(a,b){let y=dt(b).getUTCFullYear()-dt(a).getUTCFullYear();while(y>0&&addM(a,12*y)>b)y--;return Math.max(0,y)}
// avos13(adm, fim): meses (avos) de 13º proporcional no ano da saída. Conta o mês em que a pessoa trabalhou 15 dias ou mais.
function avos13(adm,fim){
  const y=dt(fim).getUTCFullYear();let c=0;
  for(let m=0;m<=dt(fim).getUTCMonth();m++){
    const ws=Math.max(Date.UTC(y,m,1),adm),we=Math.min(Date.UTC(y,m+1,0),fim);
    if(we>=ws&&days(ws,we)+1>=15)c++;
  }
  return c;
}
// avosFer(adm, fim): meses (avos) de férias proporcionais desde o último aniversário de admissão (máximo 12).
function avosFer(adm,fim){
  const a=addM(adm,12*anos(adm,fim));let k=0;
  while(k<12&&addM(a,k+1)<=fim+864e5)k++;
  if(k<12&&days(addM(a,k),fim)+1>=15)k++;
  return Math.min(12,k);
}
// NOTAS exibidas abaixo do resultado, conforme o motivo da rescisão (seguro-desemprego, FGTS, etc.).
const NOTAS={
 sjc:['Você pode ter direito ao seguro-desemprego e ao saque do FGTS.','A multa de 40% do FGTS é paga pela empresa, não sai do seu bolso.'],
 ped:['Sem multa do FGTS, sem saque do FGTS e sem seguro-desemprego.','Se não cumprir o aviso, a empresa pode descontar um mês de salário.'],
 jc:['Na justa causa só entram saldo de salário e férias vencidas com 1/3.','Sem aviso, 13º proporcional, férias proporcionais, multa e saque do FGTS.'],
 ac:['Você saca até 80% do FGTS e a multa é de 20%.','Não há direito ao seguro-desemprego neste tipo de saída.'],
 exp:['Você saca todo o FGTS, sem a multa de 40%.','Se o contrato acabar antes do prazo, as regras podem ser outras.']
};
// CÁLCULO DA RESCISÃO
// Motivos: sjc = sem justa causa; ped = pedido de demissão; jc = justa causa; ac = acordo (art. 484-A); exp = fim de contrato de experiência.
// Resumo das regras aplicadas:
// - Todos: saldo de salário e férias vencidas com 1/3.
// - Sem justa causa e acordo: aviso prévio de 30 dias + 3 por ano trabalhado (máx. 90); no acordo, o indenizado paga metade.
// - Justa causa: sem aviso, 13º e férias proporcionais.
// - Multa do FGTS: 40% (sem justa causa) ou 20% (acordo).
function rescisao(){
  const el=$('rsOut'),T=$('tipo').value;
  if(!$('adm').value||!$('dem').value){rows(el,'Resultado',[['Informe as duas datas.',0,'e']]);return}
  const adm=D($('adm').value),dem=D($('dem').value),b=base(),sal=num('sal')+num('var'),dep=num('dep');
  if(dem<adm){rows(el,'Resultado',[['A data de saída é anterior à de admissão.',0,'e']]);return}
  // Anos completos de serviço e dias de aviso prévio (só para demissão sem justa causa e acordo; pedido de demissão tem 30).
  const an=anos(adm,dem),avisoD=(T==='sjc'||T==='ac')?Math.min(90,30+3*an):(T==='ped'?30:0);
  const ind=$('aviso').value==='i';
  // Aviso indenizado conta como tempo trabalhado: a data final é projetada para frente e entra no 13º e nas férias proporcionais.
  const proj=(ind&&(T==='sjc'||T==='ac'))?avisoD:0;
  const fim=dem+proj*864e5;
  // Saldo de salário: dias do mês trabalhados (máximo 30) × valor do dia.
  const dd=Math.min(30,dt(dem).getUTCDate()),saldo=sal/30*dd;
  // Na justa causa não há 13º nem férias proporcionais.
  const semProp=T==='jc';
  const a13=semProp?0:avos13(adm,fim),v13=b/12*a13;
  const af=semProp?0:avosFer(adm,fim),fp=b/12*af,fpt=fp/3;
  // Férias vencidas: cada período vale um salário (base) mais 1/3.
  const nv=+$('venc').value,fv=b*nv,fvt=fv/3;
  // Aviso indenizado: base/30 × dias. No acordo paga metade.
  let aviso=0;
  if(ind&&T==='sjc')aviso=b/30*avisoD;
  if(ind&&T==='ac')aviso=b/30*avisoD/2;
  // Pedido de demissão sem cumprir o aviso: a empresa pode descontar um mês.
  let descAviso=(ind&&T==='ped')?b:0;
  // INSS e IR incidem sobre o saldo de salário e, separadamente, sobre o 13º proporcional. Férias e aviso indenizados são isentos.
  const iS=inss(saldo),irS=irrf(saldo,iS,dep),i13=inss(v13),ir13=irrf(v13,i13,dep);
  // prov = total bruto de verbas; desc = total de descontos.
  const prov=saldo+aviso+v13+fv+fvt+fp+fpt,desc=iS+irS+i13+ir13+descAviso;
  const meses=Math.max(1,Math.round(days(adm,dem)/30.44));
  // FGTS: se a pessoa não informar o saldo, estima 8% do salário por mês de contrato.
  const est=!$('fgts').value,saldoF=est?0.08*b*meses:num('fgts');
  // Percentual da multa do FGTS.
  const taxa=T==='sjc'?.4:T==='ac'?.2:0;
  // FGTS de 8% sobre as verbas rescisórias, que também entra na base da multa.
  const depRes=.08*(saldo+v13+aviso);
  const multa=taxa*(saldoF+depRes);
  const a=[['Tempo de serviço: '+an+(an===1?' ano':' anos')+(proj?' (+'+proj+' dias de aviso indenizado)':''),'','i'],
    ['Saldo de salário ('+dd+' dias)',saldo]];
  if(aviso)a.push(['Aviso prévio indenizado ('+avisoD+' dias'+(T==='ac'?', metade':'')+')',aviso]);
  if(a13)a.push(['13º proporcional ('+a13+'/12)',v13]);
  if(nv)a.push(['Férias vencidas ('+nv+')',fv],['1/3 das férias vencidas',fvt]);
  if(af)a.push(['Férias proporcionais ('+af+'/12)',fp],['1/3 das férias proporcionais',fpt]);
  a.push(['Total bruto das verbas',prov,'s']);
  if(iS)a.push(['INSS sobre o saldo de salário',iS,'d']);
  if(irS)a.push(['IR sobre o saldo de salário',irS,'d']);
  if(i13)a.push(['INSS sobre o 13º',i13,'d']);
  if(ir13)a.push(['IR sobre o 13º',ir13,'d']);
  if(descAviso)a.push(['Aviso prévio não cumprido',descAviso,'d']);
  a.push(['Líquido da rescisão',prov-desc,'t']);
  a.push(['FGTS (valores à parte)','','h']);
  a.push(['Saldo do FGTS'+(est?' (estimado)':''),saldoF,'i']);
  if(taxa)a.push(['Multa de '+taxa*100+'% paga pela empresa',multa,'i']);
  rows(el,'Resultado',a);
  el.insertAdjacentHTML('beforeend','<ul class="n">'+NOTAS[T].map(n=>'<li>'+n+'</li>').join('')+'</ul>');
  const ap=$('aviso');ap.disabled=(T==='jc'||T==='exp');
}

// ATUALIZAÇÃO E EVENTOS
// all(): refaz os três cálculos. É chamada ao carregar a página e a cada alteração de qualquer campo.
function all(){ferias();decimo();rescisao()}
// Troca de aba: marca o botão clicado e mostra só o painel com o id indicado em data-t.
document.querySelectorAll('nav button').forEach(b=>b.addEventListener('click',()=>{
  document.querySelectorAll('nav button').forEach(x=>x.setAttribute('aria-selected',x===b));
  document.querySelectorAll('.panel').forEach(p=>p.classList.toggle('on',p.id===b.dataset.t));
}));
// Qualquer digitação ou mudança em campo dispara o recálculo.
document.addEventListener('input',all);document.addEventListener('change',all);
// Preenche a data de saída com o dia de hoje e faz o primeiro cálculo.
$('dem').value=new Date().toISOString().slice(0,10);
all();
