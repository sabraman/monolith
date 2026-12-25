uniform mat4 textureMatrix;varying vec4 uvr;varying vec3 w;
    void main(){uvr=textureMatrix*vec4(position,1.);w=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}
