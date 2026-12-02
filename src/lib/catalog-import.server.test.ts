// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
vi.mock("@tanstack/react-start", () => ({ createServerFn: () => {
  const b = { middleware: () => b, inputValidator: () => b, handler: (fn: unknown) => fn }; return b;
} }));
vi.mock("@/lib/admin-auth-middleware", () => ({ requireAdminAuth: {} }));
import { detailsInput, importCatalogProducts } from "./admin.functions";
import { buildCatalogProduct, catalogImageSource, importCatalogRows, migrateCatalogImages } from "./catalog-import.server";

const store = "55c8c869-b2dd-4320-b9c7-89640f5ff8e1";
const own = "https://bbbbbbbbbbbbbbbbbbbb.supabase.co";
const image = "https://aaaaaaaaaaaaaaaaaaaa.supabase.co/storage/v1/object/sign/product-images/12345678-abcd-1234-1234-123456789abc.webp?token=fixture";
const csv = { nome: "Cafeteira", preco: "99,90", estoque: "12", imagens: image, endereco: "cafeteira", descricao_html: '<p>Detalhes originais</p><script>alert(1)</script>' };
const validate = (value: unknown) => detailsInput.parse(value);
const response = () => new Response(new Uint8Array([82,73,70,70]), { headers: { "content-type": "image/webp" } });

describe("Safe, complete draft imports", () => {
  it("preserves prices, media, variants and sanitized copy while ignoring supplied identity/visibility", () => {
    const variants = [{ name: "cor", label: "Cor", options: [{ label: "Branco", value: "branco", image }] }];
    const result = buildCatalogProduct({ ...csv, store_id: "another-store", id: "old-id", status: "active", variantes: JSON.stringify(variants), preco_comparacao: "129,90", tags: "Cozinha|Casa", descricao: "Detalhes originais" }, store, { sort_order: 5 }, 0, validate);
    expect(result).toMatchObject({ store_id: store, slug: "cafeteira", active: false, price: 99.9, previous_price: 129.9, stock: 12, sort_order: 6, catalog: { status: "draft", tags: ["Cozinha", "Casa"], description_html: "<p>Detalhes originais</p>" } });
    expect(result["id"]).not.toBe("old-id"); expect(result["variants"][0].options).toEqual(expect.arrayContaining([expect.objectContaining(variants[0]!.options[0]!)]));
    expect(result["description"]).toEqual([]);
  });
  it("rejects absent stores and invalid variants before any database mutation", () => {
    expect(()=>buildCatalogProduct(csv, "", {}, 0, validate)).toThrow();
    expect(()=>buildCatalogProduct({...csv, variantes: '[{"name":"cor"}]'}, store, {}, 0, validate)).toThrow();
    expect(()=>buildCatalogProduct({...csv, imagens: 'javascript:alert(1)'}, store, {}, 0, validate)).toThrow();
  });
  it("checks the live admin role before reading or uploading", async () => {
    await expect((importCatalogProducts as any)({ data: { store_id: store, rows: [csv] }, context: { userId: "removed-admin", supabase: { rpc: vi.fn().mockResolvedValue({ data: false }) } } })).rejects.toThrow("Acesso restrito");
  });
  it("does not accept arbitrary hosts, encoded paths or credentialed URLs for server downloads", () => {
    for (const url of ['http://127.0.0.1/a.webp', image.replace('.supabase.co', '.supabase.co.evil.test'), image.replace('https://', 'https://user:pass@'), image.replace('/12345678-', '/%2e%2e/12345678-')]) expect(catalogImageSource(url)).toBeNull();
    expect(catalogImageSource(image)?.target).toMatch(/^[a-f0-9-]+\.webp$/);
    expect(catalogImageSource(image.replace('fixture', 'renewed'))).toEqual(catalogImageSource(image));
  });
  it("copies shared gallery/variant files once and replaces every old reference", async () => {
    const upload = vi.fn().mockResolvedValue({ error: null }); const request = vi.fn().mockImplementation(async()=>response());
    const product = { media: [{url:image}], variants: [{options:[{image:image.replace('fixture','renewed')}]}], catalog: { description_html: `<img src="${image}">` } };
    const result = await migrateCatalogImages([product], { storage: { from: ()=>({upload}) } }, own, request);
    expect(request).toHaveBeenCalledTimes(1); expect(upload).toHaveBeenCalledTimes(1);
    expect(request).toHaveBeenCalledWith(image, expect.objectContaining({redirect:"error"}));
    const path = result.products[0]!["media"][0].url;
    expect(path).toMatch(/^\/api\/public\/media\/[^/]+\.webp$/);
    expect(result.products[0]!["variants"][0].options[0].image).toBe(path);
    expect(result.products[0]!["catalog"].description_html).toBe(`<img src="${path}">`);
    expect(result.bytes).toBe(4);
  });
  it("keeps existing local images and external CDN links without fetching them", async () => {
    const request=vi.fn(); const local=image.replace('aaaaaaaaaaaaaaaaaaaa','bbbbbbbbbbbbbbbbbbbb');
    const result=await migrateCatalogImages([{media:[{url:local},{url:'https://cdn.example.com/image.webp'}]}],{},own,request);
    expect(request).not.toHaveBeenCalled(); expect(result.images).toBe(0);
    expect(result.products[0]!["media"][0].url).toContain('/api/public/media/');
  });
  it("fails on unavailable or oversized images and reuses previously uploaded immutable targets", async () => {
    const upload=vi.fn().mockResolvedValue({error:{statusCode:'409'}}); const db={storage:{from:()=>({upload})}};
    await expect(migrateCatalogImages([{media:[{url:image}]}],db,own,async()=>new Response('bad',{status:403}))).rejects.toThrow('Nenhum produto');
    await expect(migrateCatalogImages([{media:[{url:image}]}],db,own,async()=>new Response('bad',{headers:{'content-type':'image/webp','content-length':String(6*1024*1024)}}))).rejects.toThrow();
    expect(upload).not.toHaveBeenCalled();
    await expect(migrateCatalogImages([{media:[{url:image}]}],db,own,async()=>response())).resolves.toMatchObject({images:1});
    expect(upload).toHaveBeenCalledWith(expect.any(String),expect.any(Uint8Array),expect.objectContaining({upsert:false}));
  });
  it("skips existing addresses without uploading or changing them; inserts new drafts in one batch", async () => {
    const scopes: Array<[string,string]> = []; let known=['cafeteira']; const upsert=vi.fn();
    const db={from:(table:string)=>{
      let selection=''; let inserted=false;
      const result=()=>({data: table==='store_settings'? {id:store}: inserted?[{id:'new',slug:'outra'}]: selection==='slug'?known.map(slug=>({slug})):{sort_order:5},error:null});
      const query:any={select:(s:string)=>{selection=s;return query;},eq:(key:string,v:string)=>{scopes.push([key,v]);return query;},in:()=>query,order:()=>query,limit:()=>query,maybeSingle:async()=>result(),then:(resolve:any)=>resolve(result()),upsert:(...args:any[])=>{upsert(...args);inserted=true;return query;}};return query;
    }};
    expect(await importCatalogRows(db,store,[{...csv,imagens:''}],validate,own)).toMatchObject({created:0,skipped:1});
    expect(upsert).not.toHaveBeenCalled();
    known=[];
    expect(await importCatalogRows(db,store,[{...csv,imagens:'',endereco:'outra'}],validate,own)).toMatchObject({created:1,skipped:0});
    expect(upsert).toHaveBeenCalledWith([expect.objectContaining({store_id:store,active:false,catalog:expect.objectContaining({status:'draft'})})],{onConflict:'slug',ignoreDuplicates:true});
    expect(scopes).toContainEqual(['store_id',store]); expect(scopes).toContainEqual(['id',store]);
  });
});
