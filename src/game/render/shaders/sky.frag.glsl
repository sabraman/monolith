uniform float cloudT,clouds,fog,rain;uniform vec2 windDir;uniform vec3 horizon;varying vec3 w;
  void main(){vec3 d=normalize(w-cameraPosition);float h=max(d.y,0.);
    vec3 col=mix(horizon,vec3(.33,.43,.54)*(1.-rain*.45),pow(h,.55));
    vec2 p=d.xz/(h+.12)*1.4+windDir*cloudT+vec2(0.,cloudT*.22);
    float c=smoothstep(1.-clouds*.85,1.25-clouds*.6,fbm(p+fbm(p*.7)));
    col=mix(col,mix(vec3(.9,.91,.92),vec3(.36,.39,.43),rain),c*smoothstep(0.,.15,h));
    col=mix(horizon,col,smoothstep(0.,.03+fog*.3,h));
    gl_FragColor=vec4(col,1.);}
