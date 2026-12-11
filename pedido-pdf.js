/* Comprobantes PDF — Farmacia CESFAM Dr. Arturo Baeza Goñi.
   Diseño institucional blanco, terracota y durazno; compartido por pedidos y complementos. */
(function () {
  "use strict";
  const C={brown:[117,49,43],terra:[153,87,77],rose:[172,109,101],peach:[250,225,214],pale:[255,246,242],border:[190,133,123],ink:[48,40,39],muted:[104,94,91]};
  const W=210, M=14, R=196;
  const color=(doc,mode,arr)=>doc[mode](...arr);
  const text=(v)=>String(v??"—");
  const safeName=(s)=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"");

  async function scriptWord(doc) {
    /* Intentar tipografía manuscrita; fallback si no hay conexión de fuentes. */
    let font='"Brush Script MT", "Segoe Script", cursive';
    try {
      if (document.fonts && document.fonts.load) {
        await Promise.race([document.fonts.load('56px "Great Vibes"'), new Promise(resolve=>setTimeout(resolve,1200))]);
        if(document.fonts.check('56px "Great Vibes"')) font='"Great Vibes", "Brush Script MT", cursive';
      }
    } catch (_) {}
    const measure=document.createElement("canvas").getContext("2d");
    if(!measure)return false;
    measure.font="120px "+font;
    const width=Math.ceil(measure.measureText("Farmacia").width)+60;
    const cnv=document.createElement("canvas");
    cnv.width=width;cnv.height=200;
    const c=cnv.getContext("2d");
    if(!c) return false;
    c.clearRect(0,0,cnv.width,cnv.height);c.fillStyle="rgb(153,87,77)";
    c.textAlign="center";c.textBaseline="middle";c.font="120px "+font;
    c.fillText("Farmacia",width/2,106);
    doc.addImage(cnv.toDataURL("image/png"),"PNG",64,10.5,79,18);
    return true;
  }

  function capsule(doc){
    color(doc,"setDrawColor",C.terra);doc.setLineWidth(.7);
    color(doc,"setFillColor",C.peach);
    doc.roundedRect(145,17,15,7,3.4,3.4,"FD");
    doc.line(152.5,17.2,152.5,23.8);
    doc.setFillColor(255,255,255);
    doc.roundedRect(152.7,17.3,7,6.4,3.1,3.1,"F");
    color(doc,"setDrawColor",C.terra);doc.roundedRect(145,17,15,7,3.4,3.4,"S");
  }

  function header(doc) {
    doc.setFillColor(...C.pale); doc.ellipse(5,3,42,12,"F");
    doc.setFillColor(...C.peach); doc.ellipse(212,4,32,10,"F");
    color(doc,"setTextColor",C.terra);
    capsule(doc);
    doc.setFont("helvetica","bold");doc.setFontSize(12);
    doc.setCharSpace(.4);doc.text("CESFAM Dr. Arturo Baeza Goñi",105,37,{align:"center"});doc.setCharSpace(0);
    doc.setFillColor(...C.peach);doc.roundedRect(27,43,156,17,7,7,"F");
    color(doc,"setTextColor",C.brown);doc.setFont("times","bold");doc.setFontSize(16);
    const heading="SOLICITUD MENSUAL A FARMACIA";
    if(doc.getTextWidth(heading)>166) doc.setFontSize(16*166/doc.getTextWidth(heading));
    doc.text(heading,105,54,{align:"center"});
  }

  function infoBlock(doc,data){
    const entries=[
      ["Servicio",text(data.service)],
      ["Período",text(data.period)],
      ["Realizado por",text(data.requester||data.actor)],
      ["Fecha y hora",new Date(data.submittedAt).toLocaleString("es-CL",{dateStyle:"short",timeStyle:"short"})]
    ];
    if(data.type==="complemento") entries.push(["Tipo de solicitud","Solicitud adicional"]);
    entries.push(["Observaciones",data.observation?.trim()||"Sin observaciones"]);
    let y=69;
    const leftWidth=47, totalWidth=182, minH=9.6;
    for(const [label,value] of entries){
      doc.setFont("helvetica","normal");doc.setFontSize(9.2);
      const parts=doc.splitTextToSize(String(value),totalWidth-leftWidth-8);
      const h=Math.max(minH,parts.length*4.6+4);
      doc.setFillColor(...C.pale);doc.rect(M,y,leftWidth,h,"F");
      doc.setDrawColor(...C.border);doc.setLineWidth(.18);
      doc.rect(M,y,totalWidth,h,"S");
      doc.line(M+leftWidth,y,M+leftWidth,y+h);
      color(doc,"setTextColor",C.brown);doc.setFont("helvetica","bold");
      doc.text(label,M+4,y+Math.min(6,h/2+1));
      color(doc,"setTextColor",C.ink);doc.setFont("helvetica","normal");
      doc.text(parts,M+leftWidth+4,y+6);
      y+=h;
    }
    return y;
  }

  function footer(doc,p,pageCount){
    doc.setPage(p);
    doc.setDrawColor(...C.terra);doc.setLineWidth(.35);doc.line(M,278,R,278);
    color(doc,"setTextColor",C.brown);doc.setFont("helvetica","italic");doc.setFontSize(8);
    doc.text("Documento generado automáticamente por la plataforma",M,285);
    doc.text("de solicitud de pedidos a Farmacia.",M,289);
    doc.setFont("helvetica","normal");doc.setFontSize(8);
    doc.text("Página "+p+" de "+pageCount,R,287,{align:"right"});
    // Acento durazno discreto en el borde inferior.
    doc.setFillColor(...C.peach);doc.rect(0,295,W,2,"F");
  }

  async function download(data){
    if(!window.jspdf?.jsPDF) throw new Error("No está disponible el generador de PDF.");
    const doc=new window.jspdf.jsPDF({orientation:"portrait",unit:"mm",format:"a4"});
    header(doc);
    const styled=await scriptWord(doc);
    if(!styled){doc.setTextColor(...C.terra);doc.setFont("times","italic");doc.setFontSize(28);doc.text("Farmacia",105,25,{align:"center"}); }
    const bottom=infoBlock(doc,data);
    const more=data.type==="complemento";
    const rows=(data.lines||[]).map(l=>[
      text(l.item),text(l.unit),
      l.current_stock==null?"Stock del pedido original":text(l.current_stock),
      text(more?l.add_requested:l.requested)
    ]);
    if(!rows.length)throw new Error("No hay insumos para incluir en la copia.");
    if(typeof doc.autoTable!=="function") throw new Error("No está disponible el generador de tablas.");
    doc.autoTable({
      startY:bottom+11,
      margin:{left:M,right:M,top:28,bottom:27},
      head:[["Insumo","Unidad","Stock actual informado",more?"Cantidad adicional solicitada":"Cantidad solicitada"]],
      body:rows,
      tableWidth:182,
      theme:"grid",
      headStyles:{fillColor:C.terra,textColor:[255,255,255],fontStyle:"bold",fontSize:8.6,halign:"center",lineColor:C.border,lineWidth:.2},
      bodyStyles:{font:"helvetica",fontSize:9,textColor:C.ink,lineColor:C.border,lineWidth:.16,valign:"middle",cellPadding:3},
      alternateRowStyles:{fillColor:C.pale},
      columnStyles:{0:{cellWidth:74},1:{cellWidth:27},2:{cellWidth:41,halign:"center"},3:{cellWidth:40,halign:"center"}},
      didDrawPage:(hook)=>{if(hook.pageNumber>1){doc.setDrawColor(...C.terra);doc.line(M,18,R,18);doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(...C.brown);doc.text("Solicitud mensual a Farmacia — continuación",M,23);}}
    });
    const total=doc.getNumberOfPages();
    for(let page=1;page<=total;page++)footer(doc,page,total);
    const filename=(more?"Solicitud_adicional_":"Pedido_")+safeName(data.service)+"_"+safeName(data.period)+".pdf";
    doc.save(filename);
  }
  window.FarmaciaPedidoPDF={download};
})();