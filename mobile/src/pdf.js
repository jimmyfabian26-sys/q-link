// Lossless, offline A4 PDF with one centered QR, no plaintext payload or external service.
export async function renderPdf(canvas){
 const w=canvas.width,h=canvas.height;
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1||w>2048||h>2048)throw Error('Dimensiones PDF inválidas');
 const rgba=canvas.getContext('2d').getImageData(0,0,w,h).data;
 const rgb=new Uint8Array(w*h*3);
 for(let i=0,j=0;i<rgba.length;i+=4){const a=rgba[i+3]/255;for(let k=0;k<3;k++)rgb[j++]=Math.round(rgba[i+k]*a+255*(1-a));}
 const compressed=new Uint8Array(await new Response(new Blob([rgb]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer());
 const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0;
 const append=value=>{const bytes=typeof value==='string'?enc.encode(value):value;chunks.push(bytes);length+=bytes.length;};
 const object=(id,body,stream)=>{offsets[id]=length;append(id+' 0 obj\n'+body);if(stream){append('\nstream\n');append(stream);append('\nendstream');}append('\nendobj\n');};
 append('%PDF-1.4\n');
 object(1,'<< /Type /Catalog /Pages 2 0 R >>');
 object(2,'<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
 object(3,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /QR 4 0 R >> >> /Contents 5 0 R >>');
 object(4,'<< /Type /XObject /Subtype /Image /Width '+w+' /Height '+h+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /FlateDecode /Length '+compressed.length+' >>',compressed);
 const size=360,drawW=w>=h?size:size*w/h,drawH=h>=w?size:size*h/w;
 const command=enc.encode('q\n'+drawW+' 0 0 '+drawH+' '+((595.28-drawW)/2)+' '+((841.89-drawH)/2)+' cm\n/QR Do\nQ\n');
 object(5,'<< /Length '+command.length+' >>',command);
 const xref=length;
 append('xref\n0 6\n0000000000 65535 f \n');
 for(let i=1;i<=5;i++)append(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 append('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+xref+'\n%%EOF\n');
 const out=new Uint8Array(length);let pos=0;for(const chunk of chunks){out.set(chunk,pos);pos+=chunk.length;}
 let binary='';for(let i=0;i<out.length;i+=8192)binary+=String.fromCharCode(...out.subarray(i,i+8192));
 return btoa(binary);
}
