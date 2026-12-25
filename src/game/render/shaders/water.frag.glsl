uniform sampler2D tDiffuse;
    uniform float T,realT,fog,rain,windGust,ice,cover;
    uniform vec2 windDir;uniform vec3 horizon;
    uniform vec4 uRipples[MAX_RIPPLES];
    varying vec4 uvr;varying vec3 w;
    void main(){vec2 p=w.xz;
      float gust=0.65+0.35*sin(T*0.9+fbm(p*0.18)*6.283);
      float wEff=windGust*gust;
      vec2 q=p*1.7+windDir*(T*.42)+vec2(T*.12,-T*.18);float e=.08;
      vec2 n=vec2(noise(q+vec2(e,0))-noise(q-vec2(e,0)),noise(q+vec2(0,e))-noise(q-vec2(0,e)))*(.025+wEff*.42);
      n+=windDir*sin(dot(p,windDir)*3.2-T*3.8+fbm(p*0.5)*3.0)*wEff*0.035;
      vec2 cell=floor(p/.7);
      for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
        vec2 c=cell+vec2(i,j);float r=hash(c+7.3);
        float t=T*1.3+r*9.;float life=fract(t);vec2 k=c+floor(t)*.137;
        if(hash(k+3.1)>rain)continue;
        vec2 o=p-(c+vec2(hash(k),hash(k+1.7)))*.7;float d=length(o);
        float x=d-life*.65;
        n+=o/(d+.001)*sin(x*45.)*exp(-x*x*180.)*(1.-life)*.35;
      }
      float rippleHighlight = 0.0;
      for(int i=0;i<MAX_RIPPLES;i++){
        vec4 rp=uRipples[i];
        float age=realT-rp.z;
        if(rp.w>0.001 && age>0.0 && age<3.2){
          vec2 o=p-rp.xy;
          float d=length(o);
          float radius=age*(1.15+0.45*rp.w);
          float x=d-radius;
          float env=exp(-x*x*16.0)*exp(-age*0.95)*smoothstep(0.0,0.08,age);
          float wave=sin(x*26.0)*env*rp.w;
          n+=o/(d+0.001)*wave*0.42;
          rippleHighlight += (0.5+0.5*cos(x*26.0))*env*rp.w;
        }
      }
      n*=1.-smoothstep(0.,.5,ice);
      float dist=length(cameraPosition-w);n*=1./(1.+dist*.04);
      vec3 v=normalize(cameraPosition-w);
      vec3 refl=texture2DProj(tDiffuse,uvr+vec4(n*uvr.w*.12,0,0)).rgb;
      vec2 b=p-v.xz/max(v.y,.08)*.2+n*.08;
      vec3 bed=mix(vec3(.07,.085,.085),vec3(.17,.17,.15),fbm(b*3.))+noise(b*28.)*.025;
      float f=.22+.78*pow(1.-max(v.y,0.),3.);
      vec3 col=mix(bed,refl*.92,f);
      float rimFade = (1.-smoothstep(0.,.5,ice)) * (1.-smoothstep(0.,.4,cover));
      col += mix(vec3(.78,.86,.9), refl, 0.35) * min(rippleHighlight, 1.4) * 0.22 * rimFade;
      float m=fbm(p*.35);
      float iz=smoothstep(m-.1,m+.1,ice*1.2-.1);
      float crack=1.-smoothstep(0.,.025,abs(noise(p*1.3+fbm(p))-.5));
      col=mix(col,mix(vec3(.55,.64,.68),refl,.3)+crack*.12+noise(p*9.)*.03,iz*.85);
      float sn=smoothstep(m-.12,m+.12,cover*1.3-.15);
      col=mix(col,vec3(.83,.86,.89)+noise(p*14.)*.05+(fbm(p*1.5)-.5)*.12,sn);
      float k=1.-exp(-dist*dist*pow(.004+fog*.035,2.));
      gl_FragColor=vec4(mix(col,horizon,k),1.);}
