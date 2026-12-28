"""Renderiza la vista aérea de Terranova (public/assets/terranova/mapa-3d.webp).

La geometría de escena.json (en metros) sale del plano U-1: lotes, manzanas,
separadores y zona social. El encuadre (CX, CY, FW) es el mismo con el que se
calcularon los porcentajes de lotes.json: si cambia, hay que recalcularlos.

Uso: pip install bpy==4.5.0 shapely   (Python 3.11)
     python render.py 6144 3456 32 salida.png          mapa completo, unos 15 min
     python render.py 1600 900 20 prueba.png           prueba rápida
     python render.py 12288 6912 20 carpeta tiles      detalle por cuadros (los de
                                                       detalle.json), para el acercamiento
     python render.py 12288 6912 20 carpeta tiles 5-3  solo esos cuadros
"""
import bpy,json,os,sys,math,random
from mathutils import noise as mn, Vector
from shapely.geometry import Polygon,LineString,Point,MultiPolygon
from shapely.ops import unary_union
from shapely.prepared import prep
W,H,SPP,OUT=int(sys.argv[1]),int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]
TILES=len(sys.argv)>5 and sys.argv[5]=="tiles"
BORDER=[float(v) for v in sys.argv[5].split(",")] if len(sys.argv)>5 and not TILES else None
D=json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),"escena.json"))); F=D["F"]; random.seed(7)
CX,CY,FW=-4.0,27.0,1104.0
bpy.ops.wm.read_factory_settings(use_empty=True); sc=bpy.context.scene; col=sc.collection
def srgb(h,a=1):
    h=h.lstrip("#"); c=[int(h[i:i+2],16)/255 for i in(0,2,4)]; return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in c)+(a,)
def mat(name,cols,scales=(.05,.6,6),rough=.9,bump=.0,rand=0,trans=0,stops=(.3,.5,.7),objrand=False,spec=.2,mix2=.35):
    m=bpy.data.materials.new(name); m.use_nodes=True; N=m.node_tree.nodes; K=m.node_tree.links; b=N["Principled BSDF"]
    b.inputs["Roughness"].default_value=rough; b.inputs["Specular IOR Level"].default_value=spec
    if isinstance(cols,str): b.inputs["Base Color"].default_value=srgb(cols); last=None
    else:
        g=N.new("ShaderNodeNewGeometry"); acc=None
        for i,s in enumerate(scales):
            t=N.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=s; t.inputs["Detail"].default_value=5; K.new(g.outputs["Position"],t.inputs["Vector"])
            if acc is None: acc=t.outputs["Fac"]
            else:
                mx=N.new("ShaderNodeMix"); mx.inputs["Factor"].default_value=mix2; K.new(acc,mx.inputs["A"]); K.new(t.outputs["Fac"],mx.inputs["B"]); acc=mx.outputs["Result"]
        r=N.new("ShaderNodeValToRGB"); K.new(acc,r.inputs["Fac"]); e=r.color_ramp.elements
        while len(e)<len(cols): e.new(.5)
        for i,c in enumerate(cols): e[i].position=stops[i] if len(cols)==len(stops) else i/(len(cols)-1)*.5+.25; e[i].color=srgb(c)
        last=r.outputs["Color"]
        if rand:
            if objrand: q=N.new("ShaderNodeObjectInfo"); src=q.outputs["Random"]
            else: q=N.new("ShaderNodeAttribute"); q.attribute_name="tone"; src=q.outputs["Fac"]
            hs=N.new("ShaderNodeHueSaturation"); 
            for inp,(lo,hi) in {"Value":(1-rand,1+rand),"Hue":(.5-rand*.09,.5+rand*.05)}.items():
                mr=N.new("ShaderNodeMapRange"); mr.inputs["To Min"].default_value=lo; mr.inputs["To Max"].default_value=hi; K.new(src,mr.inputs["Value"]); K.new(mr.outputs["Result"],hs.inputs[inp])
            K.new(last,hs.inputs["Color"]); last=hs.outputs["Color"]
        K.new(last,b.inputs["Base Color"])
        if bump:
            t=N.new("ShaderNodeTexNoise"); t.inputs["Scale"].default_value=3.2; t.inputs["Detail"].default_value=8; K.new(g.outputs["Position"],t.inputs["Vector"])
            bp=N.new("ShaderNodeBump"); bp.inputs["Strength"].default_value=bump; bp.inputs["Distance"].default_value=.35; K.new(t.outputs["Fac"],bp.inputs["Height"]); K.new(bp.outputs["Normal"],b.inputs["Normal"])
    if trans:
        tr=N.new("ShaderNodeBsdfTranslucent"); ms=N.new("ShaderNodeMixShader"); ms.inputs[0].default_value=trans
        if last: K.new(last,tr.inputs["Color"])
        K.new(b.outputs[0],ms.inputs[1]); K.new(tr.outputs[0],ms.inputs[2]); K.new(ms.outputs[0],N["Material Output"].inputs["Surface"])
    return m
M=dict(
 pasture=mat("pasture",["#4a5a28","#66753a","#858a4c","#9a8f60"],(.008,.05,.9),bump=.5,stops=(.36,.47,.57,.68)),
 lot=mat("lot",["#4b5c2d","#67733b","#83884a","#a39a63"],(.045,.3,1.3,4.6),bump=.9,rand=.11,stops=(.36,.46,.55,.68),mix2=.42),
 lawn=mat("lawn",["#4d7027","#628530","#78963c"],(.06,.6,3),bump=.4,stops=(.34,.5,.66)),
 road=mat("road",["#56575a","#646568","#737376"],(.04,.7,7),rough=.95,stops=(.35,.5,.65)),
 hwy=mat("hwy",["#4e4d4c","#5c5b59","#686663"],(.03,.5,6),rough=.95,stops=(.35,.5,.65)),
 curb=mat("curb",["#d9d5ca","#e6e2d8","#efece3"],(.1,1,8),stops=(.35,.5,.65)),
 pave=mat("pave",["#b9b1a2","#cbc3b4","#d8d1c3"],(.2,1.5,9),stops=(.35,.5,.65)),
 brick=mat("brick",["#8d5a45","#a06a52","#b07b62"],(.3,2,9),stops=(.35,.5,.65)),
 deck=mat("deck",["#cdbd9d","#dccdaf","#e6dabf"],(.3,2,9),stops=(.35,.5,.65)),
 wood=mat("wood",["#6b4c33","#83603f","#97724e"],(.4,3,12),stops=(.35,.5,.65)),
 thatch=mat("thatch",["#9a7d55","#b39669","#c5aa7e"],(.5,3,14),bump=.6,stops=(.35,.5,.65)),
 tile=mat("tile",["#a39a8b","#b5ac9d","#c4bcae"],(.4,3,10),stops=(.35,.5,.65)),
 slab=mat("slab","#e9e6df"),wall=mat("wall","#f1eee7"),dark=mat("dark","#3f4347"),white=mat("white","#f6f5f1"),
 blue=mat("blue","#3b6b9e",rough=.7),red=mat("red","#a6382f",rough=.7),blue2=mat("blue2","#4f86b5",rough=.7),pink=mat("pink","#c05f93"),
 water=mat("water",["#2c93a8","#3fb0c0","#62c6cf"],(.15,1,3),rough=.08,spec=.6,bump=.12,stops=(.35,.5,.65)),
 sand=mat("sand",["#d3b98a","#dfc89d","#e8d5b0"],(.3,2,9),stops=(.35,.5,.65)),
 trunk=mat("trunk","#6a5641"),
 leafA=mat("leafA",["#48662a","#648238","#85994a"],(.4,2,5),rand=.32,trans=.3,objrand=True,stops=(.32,.5,.68)),
 leafB=mat("leafB",["#385a2c","#4f7439","#6c8c48"],(.4,2,5),rand=.3,trans=.28,objrand=True,stops=(.32,.5,.68)),
 leafC=mat("leafC",["#6a6f2b","#858338","#9a9447"],(.4,2,5),rand=.28,trans=.3,objrand=True,stops=(.32,.5,.68)),
 palm=mat("palm",["#48682a","#5d7d33","#76923f"],(.6,3,7),rand=.2,trans=.25,objrand=True,stops=(.32,.5,.68)))
def mesh(name,V,Fc,m,tone=None,link=True):
    me=bpy.data.meshes.new(name); me.from_pydata(V,[],Fc); me.materials.append(m)
    if tone:
        a=me.attributes.new("tone","FLOAT","FACE"); a.data.foreach_set("value",tone)
    me.update()
    if link: o=bpy.data.objects.new(name,me); col.objects.link(o); return o
    return me
def geoms(g): return [x for x in (g.geoms if hasattr(g,"geoms") else [g]) if x.geom_type=="Polygon" and x.area>.05]
def prism(name,gs,z0,z1,m,tones=None):
    from shapely import constrained_delaunay_triangles as cdt
    V=[];Fc=[];T=[]
    for k,g0 in enumerate(gs):
        for g in geoms(g0):
            for t in cdt(g).geoms:
                c=list(t.exterior.coords)[:3]
                if Polygon(c).exterior.is_ccw is False: c=c[::-1]
                n=len(V); V+=[(x,y,z1) for x,y in c]; Fc.append((n,n+1,n+2)); T.append(tones[k] if tones else 0)
            for ring in [g.exterior,*g.interiors]:
                c=list(ring.coords)
                for a,b in zip(c,c[1:]):
                    n=len(V); V+=[(*a,z0),(*b,z0),(*b,z1),(*a,z1)]; Fc.append((n,n+1,n+2,n+3)); T.append(tones[k] if tones else 0)
    return mesh(name,V,Fc,m,T if tones else None)
P=lambda q:Polygon(q).buffer(0)
per=P(D["per"]); lots=[(l["num"],l["mz"],P(l["poly"])) for l in D["lots"]]
social=P(F["social"]); kid=P(F["kid"]); hw=LineString(F["road"]); hwp=hw.buffer(5.2); med=[P(m) for m in D["med"]]
gate=P(F["gate"]); gc=gate.centroid
# ground
g=1000; mesh("ground",[(-g,-g,0),(g,-g,0),(g,g,0),(-g,g,0)],[(0,1,2,3)],M["pasture"])
prism("hwy",[hwp],0,.06,M["hwy"]); prism("hwyshoulder",[hw.buffer(7).difference(hwp)],0,.04,M["pave"])
L=hw.length; prism("dash",[LineString([hw.interpolate(d),hw.interpolate(d+3)]).buffer(.12) for d in range(0,int(L)-4,9)],.06,.09,M["white"])
near=hw.interpolate(hw.project(gc)); ent=LineString([near,gc,(gc.x+ (gc.x-near.x)*.9,gc.y+(gc.y-near.y)*.9)]).buffer(9.5)
prism("roads",[unary_union([per,ent]).difference(hwp)],0,.08,M["road"])
prism("blocks",[unary_union([p.buffer(.4) for n,m,p in lots if m==k]).buffer(.6).buffer(2.2,join_style=1).buffer(-1.7,join_style=1).intersection(per.buffer(.5)) for k in {m for _,m,_ in lots}],0,.26,M["curb"])
rnd=random.Random(3); prism("lots",[p.buffer(-.24,join_style=2) for _,_,p in lots],.2,.34,M["lot"],[rnd.random() for _ in lots])
prism("medc",med,0,.24,M["curb"]); prism("medg",[m.buffer(-.35) for m in med],.2,.32,M["lawn"])
prism("green",[P(F["green"])],0,.24,M["curb"]); prism("greeng",[P(F["green"]).buffer(-.6)],.2,.32,M["lawn"])
# social area
paths=[LineString(q).buffer(1.6) for q in F["paths"]]; plaza=social.difference(social.buffer(-2.4))
prism("soc",[social],0,.24,M["pave"]); prism("socg",[social.buffer(-2.4).difference(unary_union(paths+[P(F["deck"]),P(F["court"]).buffer(2.4),P(F["padel"]).buffer(1.6)]))],.2,.33,M["lawn"])
prism("deck",[P(F["deck"]).intersection(social)],.2,.4,M["deck"]); prism("bp",[unary_union([paths[1].buffer(-.2),paths[2].buffer(-.2)]).difference(P(F["court"]).buffer(2.4))],.2,.36,M["brick"])
pk=P(F["poolk"]).difference(P(F["pool"]).buffer(.6)); prism("pr",[unary_union([P(F["pool"]),pk]).buffer(.7)],.2,.5,M["slab"]); prism("pw",[P(F["pool"]),pk],.2,.52,M["water"])
def lines(q,m,off=0,w=.14,z=.56): prism("ln",[P(q).buffer(-off).exterior.buffer(w/2)],z-.02,z,m)
def quad(q): return [Vector(a) for a in q[:4]]
def court(q,outer,inner,center):
    prism("c0",[P(q)],.2,.42,outer); prism("c1",[P(F["courtin"])],.4,.46,inner); prism("c2",[P(F["courtc"])],.44,.5,center); lines(F["courtin"],M["white"],.5); lines(F["courtc"],M["white"],0)
    a,b,c,d=quad(F["courtc"]); 
    for t in(1/3,.5,2/3): prism("cl",[LineString([a.lerp(d,t),b.lerp(c,t)]).buffer(.08)],.54,.57,M["white"])
    a,b,c,d=quad(F["courtin"])
    for e0,e1,s in((a,b,1),(d,c,1)):
        m=(e0+e1)/2; prism("key",[Point(m).buffer(5).intersection(P(F["courtin"]).buffer(-.5)).exterior.buffer(.08)],.54,.57,M["white"])
court(F["court"],M["blue"],M["red"],M["blue2"])
prism("pad",[P(F["padel"]).buffer(1)],.2,.4,M["slab"]); prism("pad1",[P(F["padel"])],.38,.46,M["blue"]); lines(F["padel"],M["white"],.4,z=.5); a,b,c,d=quad(F["padel"])
for t in(.18,.5,.82): prism("pl",[LineString([a.lerp(d,t),b.lerp(c,t)]).buffer(.08)],.46,.5,M["white"])
prism("net",[LineString([a.lerp(d,.5),b.lerp(c,.5)]).buffer(.05)],.4,1.4,M["dark"]); prism("glass",[P(F["padel"]).exterior.buffer(.06)],.4,3,M["white"])
def hip(q,z0,z1,h,m,over=.9,ridge=.5,wm=None):
    p=P(q); r=p.minimum_rotated_rectangle; prism("w",[p.buffer(-.4)],0,z0,wm or M["wall"]); c=[Vector(v) for v in list(r.buffer(over,join_style=2).exterior.coords)[:4]]
    if (c[1]-c[0]).length<(c[2]-c[1]).length: c=c[1:]+c[:1]
    a,b,cc,d=c; ax=(b-a).normalized(); s=(d-a).length; k=s*ridge; m1=(a+d)/2+ax*k; m2=(b+cc)/2-ax*k
    V=[(*v,z0) for v in c]+[(*m1,z0+h),(*m2,z0+h)]; mesh("roof",V,[(0,1,5,4),(1,2,5),(2,3,4,5),(3,0,4),(0,3,2,1)],m)
hip(F["kiosk"],3.6,0,5.2,M["thatch"],1.6,.55,M["wood"])
kq=quad(F["kiosk"]); km=sum(kq,Vector((0,0)))/4; ax=(kq[1]-kq[0]).normalized(); ay=Vector((-ax.y,ax.x))
w=((kq[3]-kq[0]).length)/2+2.6; h=3.6; V=[(*(km-ax*4+ay*w),h),(*(km+ax*4+ay*w),h),(*(km+ay*w*.98),h+3.4),(*(km-ax*4-ay*w),h),(*(km+ax*4-ay*w),h),(*(km-ay*w*.98),h+3.4),(*km,h+5.4)]
mesh("gab",V,[(0,2,6),(2,1,6),(4,5,6),(5,3,6),(0,6,3),(1,4,6)],M["thatch"])
hip(F["cowork"],3.8,0,2.2,M["tile"],.8); hip(F["cine"],4.6,0,2.0,M["tile"],.8)
for q in F["locales"]: prism("loc",[P(q)],0,3,M["wall"]); prism("locr",[P(q).buffer(.5,join_style=2)],3,3.25,M["dark"])
pg=LineString(F["pergola"]); prism("pgf",[pg.buffer(1.5)],.2,.38,M["brick"])
for i in range(int(pg.length/.9)):
    p=pg.interpolate(i*.9); q=pg.interpolate(i*.9+.1); n=Vector((-(q.y-p.y),q.x-p.x)).normalized()*2; prism("sl",[LineString([(p.x-n.x,p.y-n.y),(p.x+n.x,p.y+n.y)]).buffer(.13)],2.7,2.95,M["wood"])
for i,t in enumerate(F["games"]): prism("gm",[Point(t).buffer(2.3)],.2,.38,M["slab"]); prism("gm2",[Point(t).buffer(1.4)],.36,.42,M["pink"] if i%2 else M["sand"])
# kids park
prism("k",[kid],0,.24,M["pave"]); prism("kg",[kid.buffer(-1.6).difference(P(F["kidplaza"]))],.2,.33,M["lawn"]); prism("ks",[P(F["kidsand"])],.3,.4,M["sand"]); prism("kt",[P(F["kidsand"]).buffer(2.2).exterior.buffer(.9)],.3,.38,M["brick"]); prism("kp",[P(F["kidplaza"]).buffer(-1.5)],.2,.36,M["deck"])
# gatehouse
a=Vector((gc.x-near.x,gc.y-near.y)).normalized(); n=Vector((-a.y,a.x)); c=Vector((gc.x,gc.y))+a*2
def box(cn,l,w): return Polygon([cn+a*l+n*w,cn+a*l-n*w,cn-a*l-n*w,cn-a*l+n*w])
prism("gp",[box(c,2.6,3)],0,3.4,M["wood"]); prism("gr",[box(c,3.6,13.5)],4.2,4.8,M["dark"]); prism("gr2",[box(c,3.1,13)],4.8,4.9,M["slab"])
for s in(-12,12): prism("gw",[box(c+n*s,2.2,1.2)],0,4.2,M["wall"])
# cars
for q in F["cars"]+F["kcars"]:
    l_=LineString(q); mc=l_.interpolate(.5,True); d=Vector((q[1][0]-q[0][0],q[1][1]-q[0][1])).normalized(); e=Vector((-d.y,d.x)); c=Vector((mc.x,mc.y)); m=random.choice([M["white"],M["dark"],M["slab"],M["red"]])
    bx=lambda o,l,w:Polygon([c+d*(o+l)+e*w,c+d*(o+l)-e*w,c+d*(o-l)-e*w,c+d*(o-l)+e*w]).buffer(-.25).buffer(.25)
    prism("car",[bx(0,2.2,.95)],.3,1.0,m); prism("cab",[bx(-.2,1.25,.8)],1.0,1.5,M["dark"]); prism("cabr",[bx(-.2,.85,.72)],1.5,1.55,m)
# umbrellas + loungers near pool
pp=P(F["pool"]); dk=P(F["deck"]).buffer(-1)
ring=pp.buffer(3.2).exterior
for i in range(int(ring.length/3.4)):
    q=ring.interpolate(i*3.4)
    if dk.contains(q):
        n0=8; V=[(q.x,q.y,2.7)]+[(q.x+1.25*math.cos(j*math.tau/n0),q.y+1.25*math.sin(j*math.tau/n0),2.2) for j in range(n0)]; mesh("um",V,[(0,j+1,(j+1)%n0+1) for j in range(n0)],M["white"])
# vegetation
def tree(name,m,seed,R=4.2,H=8,n=2600,leaf=.62,blobs=8):
    r=random.Random(seed); B=[(Vector((r.gauss(0,R*.42),r.gauss(0,R*.42),H*.62+r.uniform(-.9,1.6))),R*r.uniform(.42,.66)) for _ in range(blobs)]; V=[];Fc=[]
    for i in range(n):
        c,s=B[i%blobs]; v=Vector((r.gauss(0,1),r.gauss(0,1),r.gauss(.35,1))).normalized(); p=c+v*s*(r.random()**.35); nn=(v+Vector((r.gauss(0,.6),r.gauss(0,.6),r.gauss(.3,.6)))).normalized()
        t=nn.cross(Vector((r.random(),r.random(),r.random()))).normalized(); b=nn.cross(t); l=leaf*r.uniform(.6,1.25); k=len(V); V+=[p-t*l*.5,p+b*l*.42,p+t*l*.62,p-b*l*.42]; Fc.append((k,k+1,k+2,k+3))
    for j in range(6):
        a0=j*math.tau/6; a1=a0+math.tau/6; k=len(V); V+=[(.22*math.cos(a0),.22*math.sin(a0),0),(.22*math.cos(a1),.22*math.sin(a1),0),(.14*math.cos(a1),.14*math.sin(a1),H*.6),(.14*math.cos(a0),.14*math.sin(a0),H*.6)]; Fc.append((k,k+1,k+2,k+3))
    return mesh(name,V,Fc,m,link=False)
def palm(seed):
    r=random.Random(seed);V=[];Fc=[];H=7.5
    for i in range(17):
        a=i*2.4; el=r.uniform(.1,.75); L=r.uniform(2.9,3.7); d=Vector((math.cos(a),math.sin(a),0)); e=Vector((-d.y,d.x,0)); pt=lambda t:d*(L*t)+Vector((0,0,H+L*t*el-2.6*t*t))
        for j in range(20):
            t=.08+j/20*.92; p=pt(t); l=1.05*math.sin(math.pi*min(1,t*.9+.12))
            for s in(-1,1): k=len(V); V+=[p-d*.1,p+d*.1,p+d*(.28*l+.1)+e*s*l+Vector((0,0,-.35*l))]; Fc.append((k,k+1,k+2))
    for j in range(6):
        a0=j*math.tau/6; a1=a0+math.tau/6; k=len(V); V+=[(.2*math.cos(a0),.2*math.sin(a0),0),(.2*math.cos(a1),.2*math.sin(a1),0),(.14*math.cos(a1),.14*math.sin(a1),H),(.14*math.cos(a0),.14*math.sin(a0),H)]; Fc.append((k,k+1,k+2,k+3))
    return mesh("palm",V,Fc,M["palm"],link=False)
A=[tree("A%d"%i,M["leafA"],i) for i in range(4)]; B=[tree("B%d"%i,M["leafB"],20+i,R=4.8,H=9,n=3000,blobs=10) for i in range(4)]; C=[tree("C%d"%i,M["leafC"],40+i,R=3.6,H=6.5,n=2200) for i in range(3)]; PL=[palm(i) for i in range(3)]
def put(me,x,y,s=1):
    o=bpy.data.objects.new("t",me); o.location=(x,y,.2); o.scale=(s*random.uniform(.93,1.07),s*random.uniform(.93,1.07),s); o.rotation_euler=(0,0,random.uniform(0,6.283)); col.objects.link(o)
for t in F["trees"]+F["ktrees"]: put(random.choice(A+C),*t,random.uniform(.55,.8))
for t in F["palms"]+F["kpalms"]: put(random.choice(PL),*t,random.uniform(.8,1))
for m in med:
    r=m.minimum_rotated_rectangle; c=list(r.exterior.coords); a,b,cc=Vector(c[0]),Vector(c[1]),Vector(c[2]); 
    if (b-a).length<(cc-b).length: p0,p1=(a+b)/2,(cc+Vector(c[3]))/2
    else: p0,p1=(b+cc)/2,(a+Vector(c[3]))/2
    n0=max(1,round((p1-p0).length/11)); 
    for i in range(n0):
        q=p0.lerp(p1,(i+.5)/n0)
        if m.contains(Point(q)): (put(random.choice(A),q.x,q.y,random.uniform(.62,.78)) if i%2 else put(random.choice(PL),q.x,q.y,.95))
gg=P(F["green"])
walk=unary_union([p.buffer(2.0) for _,_,p in lots]).difference(unary_union([p.buffer(.3) for _,_,p in lots])); ave=unary_union([m.buffer(9.5) for m in med]).buffer(3)
side=walk.intersection(ave); acc=[]
for g1 in geoms(side):
    if g1.area<20: continue
    r1=list(g1.minimum_rotated_rectangle.exterior.coords); a1,b1,c1,d1=[Vector(v) for v in r1[:4]]
    if (b1-a1).length<(c1-b1).length: a1,b1,c1,d1=b1,c1,d1,a1
    q0,q1=(a1+d1)/2,(b1+c1)/2; n1=int((q1-q0).length/17)
    for i in range(n1): v=q0.lerp(q1,(i+.5)/n1); put(random.choice(A),v.x,v.y,random.uniform(.5,.62))
# Trees along the inner streets, one every couple of lots
for k in sorted({m for _,m,_ in lots}):
    bl=unary_union([p.buffer(.4) for n,m,p in lots if m==k]).buffer(-1.1)
    for g1 in geoms(bl):
        e1=g1.exterior; d1=random.uniform(2,12)
        while d1<e1.length:
            q=e1.interpolate(d1); d1+=random.uniform(11,24)
            if not ave.contains(q): put(random.choice(A+A+C),q.x,q.y,random.uniform(.42,.66))
for i in range(14):
    x0,y0,x1,y1=gg.bounds; q=Point(random.uniform(x0,x1),random.uniform(y0,y1))
    if gg.buffer(-2).contains(q): put(random.choice(A+PL),q.x,q.y,.7)
keep=prep(unary_union([per.buffer(5.5),hw.buffer(11),ent.buffer(5),P(F["green"]).buffer(5)])); cnt=0
x=-640
while x<640:
    y=-330
    while y<390:
        jx,jy=x+random.uniform(-3.4,3.4),y+random.uniform(-3.4,3.4)
        v=mn.noise(Vector((jx*.0065+3,jy*.0065-2,1.3)))+.55*mn.noise(Vector((jx*.02,jy*.02,7)))
        edge=per.distance(Point(jx,jy)) if v<.1 else 99
        pr=1 if v>.1 else (.5 if v>-.02 else (.4 if 6<edge<12 else .035))
        if random.random()<pr and not keep.contains(Point(jx,jy)):
            put(random.choice(B+A if v>.1 else A+C+B),jx,jy,random.uniform(.75,1.35) if v>.1 else random.uniform(.5,1.05)); cnt+=1
        y+=6.8
    x+=6.8
print("trees",cnt)
# light, camera
su=bpy.data.lights.new("sun","SUN"); su.energy=5.0; su.angle=.02; su.color=(1,.93,.82); so=bpy.data.objects.new("sun",su); so.rotation_euler=(math.radians(52),0,math.radians(212)); col.objects.link(so)
wd=bpy.data.worlds.new("w"); sc.world=wd; wd.use_nodes=True; wd.node_tree.nodes["Background"].inputs[0].default_value=(.66,.76,.95,1); wd.node_tree.nodes["Background"].inputs[1].default_value=.85
ca=bpy.data.cameras.new("c"); ca.type="ORTHO"; ca.ortho_scale=FW; ca.clip_end=500; co=bpy.data.objects.new("c",ca); co.location=(CX,CY,200); col.objects.link(co); sc.camera=co
r=sc.render; r.engine="CYCLES"; r.resolution_x=W; r.resolution_y=H; r.resolution_percentage=100; r.threads_mode="FIXED"; r.threads=12
cy=sc.cycles; cy.samples=SPP; cy.use_denoising=True; cy.max_bounces=5; cy.diffuse_bounces=2; cy.adaptive_threshold=.03; cy.use_auto_tile=True; cy.tile_size=2048
if BORDER: r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x,r.border_min_y,r.border_max_y=BORDER
sc.view_settings.view_transform="AgX"; sc.view_settings.look="AgX - Medium High Contrast"; sc.view_settings.exposure=.25
r.image_settings.file_format="PNG"
if not TILES:
    r.filepath=OUT; bpy.ops.render.render(write_still=True)
else:
    # Cada cuadro se renderiza con un margen que luego se recorta, para que el
    # reductor de ruido no deje costuras entre uno y otro.
    import cv2,time
    T,PAD=1024,16; here=os.path.dirname(os.path.abspath(__file__)); os.makedirs(OUT,exist_ok=True); r.use_persistent_data=True
    names=sys.argv[6:] or json.load(open(os.path.join(here,"detalle.json")))["tiles"]
    for name in names:
        dst=os.path.join(OUT,name+".webp")
        if os.path.exists(dst): continue
        t0=time.time(); c,f=map(int,name.split("-")); x0,y0=c*T,f*T; x1,y1=min(W,x0+T),min(H,y0+T)
        a,b,a1,b1=max(0,x0-PAD),max(0,y0-PAD),min(W,x1+PAD),min(H,y1+PAD)
        r.use_border=True; r.use_crop_to_border=True; r.border_min_x,r.border_max_x=a/W,a1/W; r.border_min_y,r.border_max_y=1-b1/H,1-b/H
        tmp=os.path.join(OUT,"_tmp.png"); r.filepath=tmp; bpy.ops.render.render(write_still=True)
        im=cv2.imread(tmp); assert abs(im.shape[1]-(a1-a))<=1 and abs(im.shape[0]-(b1-b))<=1,im.shape
        cv2.imwrite(dst,im[y0-b:y0-b+y1-y0,x0-a:x0-a+x1-x0],[cv2.IMWRITE_WEBP_QUALITY,78]); os.remove(tmp)
        print("cuadro",name,round(time.time()-t0),"s",flush=True)
