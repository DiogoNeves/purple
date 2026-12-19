import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { starfall } from '../src/starfall.js';

const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  for (const width of [1360, 390]) {
    const page = await browser.newPage({ viewport:{width, height:900} });
    page.setDefaultTimeout(5000);
    const project = {...starfall(), starter:false};
    project.nodes = ['Pace','Rewards','Hazards'].map((question,i)=>({
      id:'d'+i, question, parent:null, risk:'critical', answer:null, foundation:['Vision','Scope','Implementation'][i],
      options:[{name:['Fast','Gold','Rocks'][i]}, {name:'Other'}], links:[],
    }));
    const requests = [];
    await page.route('**/api/review', route=>{
      requests.push(route.request().postDataJSON());
      const code = requests.length === 1 ? 'throw Error()' : project.modules[0].code;
      return route.fulfill({json:{graph:{modules:[{id:'flight',code}],nodes:[],reply:'Ready'},model:'mock',usage:{input_tokens:400,output_tokens:60}}});
    });
    await page.addInitScript(data=>{
      if (!localStorage.getItem('purple-studio-v1')) localStorage.setItem('purple-studio-v1', JSON.stringify(data));
    }, project);
    await page.goto('http://127.0.0.1:4173/');
    const compile = page.getByRole('button',{name:/^Compile/});
    await page.getByText('Fast',{exact:true}).click();
    await page.getByText('Gold',{exact:true}).click();
    await page.reload();
    await page.getByText('Compile · 2').waitFor();
    assert.equal(requests.length,0);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await compile.click();
    await page.getByText(/game could not run/).waitFor();
    await compile.click();
    await page.getByText('Ready',{exact:true}).last().waitFor();
    assert.equal(requests.length,2);
    assert.deepEqual(requests[0],requests[1]);
    assert.deepEqual(requests[0].decisions.map(d=>d.id),['d0','d1']);
    assert.ok(await compile.isDisabled());
    const summary = page.locator('.studio-usage summary');
    await summary.click();
    await page.getByText(/2 build requests.*800 input.*120 output/).waitFor();
    await page.getByLabel('Uncached input',{exact:true}).fill('2');
    await page.getByLabel('Output',{exact:true}).fill('10');
    assert.match(await summary.innerText(), /0\.00280/);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.getByLabel('Output',{exact:true}).blur();
    if (process.env.USAGE_CAPTURE) await page.locator('.studio-usage').screenshot({path:process.env.USAGE_CAPTURE+width+'.png'});
    await page.getByText('Undo',{exact:true}).click();
    await page.getByText('Compile · 2').waitFor();
    await page.reload();
    await summary.waitFor();
    assert.match(await summary.innerText(), /0\.00280/);
    await page.getByText('Discard changes',{exact:true}).click();
    assert.ok(await compile.isDisabled());
    assert.equal(requests.length, 2);
    console.log('Passed at',width);
    await page.close();
  }
} finally { await browser.close(); }
