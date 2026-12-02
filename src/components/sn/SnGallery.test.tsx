import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { SnGallery } from './SnGallery';

const media=[{type:'image' as const,url:'/cover.jpg'},{type:'image' as const,url:'/white.jpg'},{type:'image' as const,url:'/black.jpg'}];
const thumbs={accent:'#e32636',border:'#dddddd'};
const previousScroll=Object.getOwnPropertyDescriptor(HTMLElement.prototype,'scrollTo');
beforeEach(()=>{
  vi.spyOn(HTMLElement.prototype,'clientWidth','get').mockReturnValue(320);
  Object.defineProperty(HTMLElement.prototype,'scrollTo',{configurable:true,value:function(this:HTMLElement, options:ScrollToOptions){this.scrollLeft=options.left??0;this.dispatchEvent(new Event('scroll'));}});
});
afterEach(()=>{cleanup();vi.restoreAllMocks();if(previousScroll)Object.defineProperty(HTMLElement.prototype,'scrollTo',previousScroll);else Reflect.deleteProperty(HTMLElement.prototype,'scrollTo');});

describe('product gallery image requests',()=>{
  it('uses thumbnails by default with no retired pagination controls',()=>{
    const {container}=render(<SnGallery media={media} title="Produto"/>);
    expect(container.querySelector('[data-gallery-model="thumbs"]')).toBeInTheDocument();
    expect(screen.getByRole('button',{name:'Ver imagem 1'})).toHaveAttribute('aria-current','true');
    expect(screen.queryByRole('button',{name:'Ir para 1'})).not.toBeInTheDocument();
    expect(screen.queryByRole('button',{name:/^Anterior$/})).not.toBeInTheDocument();
  });
  it('hides arrows and the thumbnail strip for a single image',()=>{
    const {container}=render(<SnGallery media={[media[0]!]} title="Produto"/>);
    expect(container.querySelector('[data-gallery-model="thumbs"]')).toBeInTheDocument();
    expect(container.querySelector('[data-gallery-thumbs]')).toBeNull();
    expect(screen.queryByRole('button',{name:'Próxima imagem'})).not.toBeInTheDocument();
  });
  it('starts with the first catalog image and preserves manual navigation on ordinary rerenders',()=>{
    const {rerender}=render(<SnGallery media={media} title="Produto" thumbs={thumbs}/>);
    expect(screen.getByRole('button',{name:'Ver imagem 1'})).toHaveAttribute('aria-current','true');
    fireEvent.click(screen.getByRole('button',{name:'Ver imagem 3'}));
    rerender(<SnGallery media={media} title="Produto atualizado" thumbs={thumbs}/>);
    expect(screen.getByRole('button',{name:'Ver imagem 3'})).toHaveAttribute('aria-current','true');
  });
  it('returns to the variant photo on another explicit click even when its URL is unchanged',()=>{
    const selected={url:'/white.jpg'};
    const {rerender}=render(<SnGallery media={media} title="Produto" thumbs={thumbs} imageSelection={selected}/>);
    expect(screen.getByRole('button',{name:'Ver imagem 2'})).toHaveAttribute('aria-current','true');
    fireEvent.click(screen.getByRole('button',{name:'Ver imagem 1'}));
    rerender(<SnGallery media={media} title="Produto" thumbs={thumbs} imageSelection={selected}/>);
    expect(screen.getByRole('button',{name:'Ver imagem 1'})).toHaveAttribute('aria-current','true');
    rerender(<SnGallery media={media} title="Produto" thumbs={thumbs} imageSelection={{url:'/white.jpg'}}/>);
    expect(screen.getByRole('button',{name:'Ver imagem 2'})).toHaveAttribute('aria-current','true');
  });
});
