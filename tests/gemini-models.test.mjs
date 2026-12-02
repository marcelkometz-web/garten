import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';

const bundle=await readFile(new URL('../app.js',import.meta.url),'utf8');
// Execute the deployed bundle's functions with fake storage/DOM and no app startup.
function section(start,end){
  const from=bundle.indexOf(start),to=bundle.indexOf(end,from+start.length);
  assert.ok(from>=0&&to>from,`bundle section ${start} exists`);
  return bundle.slice(from,to);
}
const catalog=section('var mi=','function Jo(');
const preferences=section('var ot=new Map,We=null,cl=','function en(');
const request=section('async function Dt(','async function mo(');
const adminLimits=section('async function I(P){','async function D(P=0)');
const checkboxFactory=section('_=(P,F,z)=>',';async function T(){');
const currentKey='ramonas-garten-ai-model:/garten/:test-user:gemini';
const legacyKey='ramonas-garten-ai-model:/garten/:test-user';
function context({allowed=['gemini-4-carbon'],stored={},storageReadFails=false,storageWriteFails=false}={}){
  const storage=new Map(Object.entries(stored));
  const calls=[];
  const sandbox={
    p:{user:{id:'test-user'},data:{family:{ai_provider:'gemini'},capabilities:{models:{gemini:allowed,openai:['gpt-5.5']}}}},
    le:'/garten/',
    localStorage:{
      getItem(key){if(storageReadFails)throw new Error('restricted storage');return storage.get(key)??null;},
      setItem(key,value){if(storageWriteFails)throw new Error('restricted storage');storage.set(key,value);}
    },
    Be:{functions:{async invoke(name,options){calls.push({name,options});return {data:{answer:'test'}};}}}
  };
  const ctx=vm.createContext(sandbox);
  vm.runInContext(catalog+preferences+request,ctx);
  return {ctx,storage,calls,run:code=>vm.runInContext(code,ctx)};
}
const ids=(run,provider='gemini')=>Array.from(run(`An(${JSON.stringify(provider)}).map(model=>model.id)`));

test('old, new and mixed model permissions expose one Carbon choice and preserve disabled models',()=>{
  for(const allowed of [['gemini-4-argon'],['gemini-4-carbon'],['gemini-4-argon','gemini-4-carbon']]){
    const {run}=context({allowed});
    assert.deepEqual(ids(run),['gemini-4-carbon']);
    assert.equal(run('mi.find(model=>model.id==="gemini-4-carbon").label'),'Gemini 4 Carbon');
    assert.deepEqual(ids(run,'openai'),['gpt-5.5']);
  }
  for(const allowed of [[],['gemini-3.8-flash']]){
    const {run}=context({allowed});
    assert.equal(ids(run).includes('gemini-4-carbon'),false);
  }
});

test('saved Argon choices from both storage keys migrate before permission validation',()=>{
  for(const key of [currentKey,legacyKey]){
    const {run,storage}=context({allowed:['gemini-4-argon'],stored:{[key]:'gemini-4-argon'}});
    assert.equal(run('Tn("gemini")'),'gemini-4-carbon');
    assert.equal(storage.get(currentKey),'gemini-4-carbon');
  }
  const {run}=context({stored:{[currentKey]:'gemini-4-carbon'}});
  assert.equal(run('Tn("gemini")'),'gemini-4-carbon');
  run('p.data.capabilities.models.gemini=[]');
  assert.equal(run('Tn("gemini")'),'');
});

test('disabled Carbon stays disabled and storage restrictions do not block model selection',()=>{
  assert.equal(context({allowed:[],stored:{[currentKey]:'gemini-4-argon'}}).run('Tn("gemini")'),'');
  assert.equal(context({stored:{[currentKey]:'gemini-4-argon'},storageWriteFails:true}).run('Tn("gemini")'),'gemini-4-carbon');
  assert.equal(context({storageReadFails:true}).run('Tn("gemini")'),'');
  const {run}=context({stored:{'ramonas-garten-ai-model:/garten/:test-user:openai':'gpt-5.5'}});
  assert.equal(run('Tn("openai")'),'gpt-5.5');
});

test('Carbon, its legacy alias and Gemini server defaults receive the longer timeout',async()=>{
  const {ctx,calls}=context();
  for(const [provider,model,timeout] of [
    ['gemini','gemini-4-carbon',135000],['gemini','gemini-4-argon',135000],
    ['gemini','gemini-3.8-flash',55000],['gemini','',135000],['gemini',undefined,135000],
    [undefined,'',135000],[undefined,undefined,135000],[undefined,'gemini-4-carbon',135000],
    [undefined,'gemini-3.8-flash',55000],['openai','',55000],['openai',undefined,55000],
    ['openai','gpt-5.5',55000],['openai','gemini-4-carbon',55000]
  ]){
    ctx.input={provider,model,mode:'question',question:'Test'};
    await vm.runInContext('Dt(input)',ctx);
    const call=calls.at(-1);
    assert.equal(call.name,'garden-ai');
    assert.equal(call.options.timeout,timeout);
    assert.equal(call.options.body,ctx.input);
  }
});

class Element{
  constructor(tag,attrs={},children=[]){this.tag=tag;this.attrs=attrs;this.children=children.flat(Infinity).filter(value=>value!=null);this.checked=attrs.checked;this.value=attrs.value;this.listeners={};}
  append(...children){this.children.push(...children.flat(Infinity));}
  replaceChildren(...children){this.children=children.flat(Infinity);}
  addEventListener(name,handler){this.listeners[name]=handler;}
  querySelector(tag){return this.all().find(node=>node.tag===tag);}
  all(){return [this,...this.children.filter(child=>child instanceof Element).flatMap(child=>child.all())];}
  text(){return this.children.map(child=>child instanceof Element?child.text():String(child)).join('');}
}

test('admin renders and saves Carbon once while preserving old permissions and disabled choices',async()=>{
  for(const allowed of [['gemini-4-argon'],['gemini-4-carbon'],['gemini-4-argon','gemini-4-carbon'],[]]){
    const {ctx}=context({allowed});
    const container=new Element('div'),writes=[];
    const settings={version:1,models:{gemini:allowed,openai:['gpt-5.5']},ai_hour_limit:20,ai_day_limit:100};
    Object.assign(ctx,{
      y:async input=>{if(input.action==='save_settings')writes.push(input.payload);return {settings};},
      d:()=>true,
      e:(tag,attrs,...children)=>new Element(tag,attrs,children),
      r:text=>new Element('p',{},[text]),
      i:(_label,name,value)=>new Element('label',{},[new Element('input',{name,value})]),
      a:()=>null,
      s:(_form,work)=>work(),u:container,k:()=>null,v:async()=>{},c:()=>{}
    });
    // Use the real checkbox factory and limits form, supplying only DOM primitives.
    vm.runInContext('var '+checkboxFactory+';'+adminLimits,ctx);
    await vm.runInContext('I("limits")',ctx);
    const carbonRows=container.all().filter(node=>node.tag==='label'&&node.text().startsWith('Gemini 4 Carbon'));
    assert.equal(carbonRows.length,1);
    assert.equal(carbonRows[0].querySelector('input').checked,allowed.length>0);
    const form=container.querySelector('form');
    await form.listeners.submit({preventDefault(){}});
    assert.deepEqual(Array.from(writes[0].models.gemini),allowed.length?['gemini-4-carbon']:[]);
    assert.deepEqual(Array.from(writes[0].models.openai),['gpt-5.5']);
    assert.equal(writes[0].ai_hour_limit,20);
    assert.equal(writes[0].ai_day_limit,100);
  }
});
