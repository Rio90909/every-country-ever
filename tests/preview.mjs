import {createRequire} from 'node:module'
import assert from 'node:assert/strict'
const {chromium}=createRequire(import.meta.url)('playwright-core')
const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--disable-webgl']})
try{
 const page=await browser.newPage({viewport:{width:390,height:844}})
 await page.goto('http://127.0.0.1:4187/')
 await page.getByRole('button',{name:'Learn',exact:true}).click()
 await page.getByText(/Ready offline/).first().waitFor()
 const icons=await page.evaluate(async()=>{
 const manifest=await (await fetch('manifest.webmanifest')).json()
 const urls=[...manifest.icons.map(x=>x.src),'./icons/apple-touch-icon.png']
 return Promise.all(urls.map(async url=>{
 const response=await fetch(url)
 const image=await createImageBitmap(await response.blob())
 return [response.status,response.headers.get('content-type'),image.width,image.height]
 }))
 })
 assert.deepEqual(icons,[192,512,512,180].map(n=>[200,'image/png',n,n]))
 console.log('PASS Vite preview 390x844 readiness and four PNG decodes',icons)
 await page.getByTestId('offline-storage-section').scrollIntoViewIfNeeded()
 await page.screenshot({path:'../ready.png'})
}finally{await browser.close()}
