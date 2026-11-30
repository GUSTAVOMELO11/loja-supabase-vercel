import { afterEach, describe, expect, it, vi } from 'vitest';
import { optimizeReviewImage } from './review-image-upload';
afterEach(()=>{vi.restoreAllMocks();vi.unstubAllGlobals()});
describe('review photo optimization',()=>{
 it('scales down to 1600px, preserves aspect ratio and chooses a smaller WebP',async()=>{
  const close=vi.fn();vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:3200,height:2400,close}));
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn()} as unknown as CanvasRenderingContext2D);
  let dimensions:number[]=[];vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(function(this:HTMLCanvasElement,callback){dimensions=[this.width,this.height];callback(new Blob(['small'],{type:'image/webp'}))});
  const original=new File(['original content larger'],'foto.png',{type:'image/png'});const result=await optimizeReviewImage(original);
  expect(dimensions).toEqual([1600,1200]);expect(result.type).toBe('image/webp');expect(result.name).toBe('foto.webp');expect(result.size).toBeLessThan(original.size);expect(close).toHaveBeenCalledOnce();
 });
 it('keeps the original on unsupported decoding, larger conversion or GIF animation',async()=>{
  const original=new File(['x'],'foto.png',{type:'image/png'});vi.stubGlobal('createImageBitmap',undefined);expect(await optimizeReviewImage(original)).toBe(original);
  vi.stubGlobal('createImageBitmap',vi.fn().mockResolvedValue({width:10,height:10,close:vi.fn()}));vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({drawImage:vi.fn()} as unknown as CanvasRenderingContext2D);vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(callback=>callback(new Blob(['larger than original'],{type:'image/webp'})));expect(await optimizeReviewImage(original)).toBe(original);
  const gif=new File(['GIF89a'],'foto.gif',{type:'image/gif'});expect(await optimizeReviewImage(gif)).toBe(gif);
 });
});
