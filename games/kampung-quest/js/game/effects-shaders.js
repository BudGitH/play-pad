/* ============================================================================
 * FILE: effects-shaders.js
 * PURPOSE: The shaders of the extra effects (KQ.Game.EffectsShaders): five small full-picture programs.
 * BUSINESS CONTEXT: PLAY-047. The look and its constants are the ones the owner tuned (requirements.md there).
 * HOW: the town is drawn as always, finished colours and all, into a texture (effects-passes.js). So fog, the skyline's
 *   haze and the lamp pools, which the game mixes in after its tone curve, are right without doing anything here.
 *   Light needs light values, though: `light()` runs the tone curve backwards, `show()` runs it forwards again. The
 *   result is always "the game's own pixel + (shown with the effects - shown without)", so a pixel that no effect
 *   touches stays exactly what it was, also where the curve cannot be undone.
 * PASSES: AIR (half size: R = contact shading, G = lit haze), SMOOTH (its blur, keeps edges), BRIGHT (what glows),
 *   GLOW (blur of that), FINAL (to the screen).
 * DEPENDENCIES: three.js r147's ACES curve (copied here: keep it the same) and the colour lift of world/lighting.js (GRADE).
 * ========================================================================== */
(function (KQ) {
  "use strict";
  const G = (KQ.Game = KQ.Game || {});

  const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4( position.xy, 0.0, 1.0 ); }`;

  /** Depth to metres and back to a point in front of the camera; `proj` may be off-centre (camera.js view offsets). */
  const DEPTH = `
    varying vec2 vUv;
    uniform highp sampler2D tDepth;
    uniform mat4 proj;
    uniform vec2 texel;
    float rawDepth( vec2 uv ) { return texture2D( tDepth, uv ).r; }
    float viewZ( float d ) { return -proj[3][2] / ( d * 2.0 - 1.0 + proj[2][2] ); }
    vec3 viewPos( vec2 uv ) {
      float z = viewZ( rawDepth( uv ) );
      return vec3( ( uv * 2.0 - 1.0 + vec2( proj[2][0], proj[2][1] ) ) * -z / vec2( proj[0][0], proj[1][1] ), z );
    }
    float noise( vec2 p ) { return fract( 52.9829189 * fract( dot( p, vec2( 0.06711056, 0.00583715 ) ) ) ); }
    const float SKY = 0.99999;`;

  /** The game's tone curve (ACES in three.js r147, after the colour lift), forwards and backwards. */
  const TONE = `
    const vec3 LUMA = vec3( 0.2126, 0.7152, 0.0722 );
    const float GRADE = ${KQ.WorldParts.Lighting.GRADE.toFixed(4)};
    const mat3 ACES_IN = mat3( 0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777 );
    const mat3 ACES_OUT = mat3( 1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602 );
    vec3 colourful( vec3 c, float s ) { return mix( vec3( dot( c, LUMA ) ), c, s ); }
    vec3 toScreen( vec3 c ) {
      return mix( c * 12.92, 1.055 * pow( max( c, vec3( 1e-5 ) ), vec3( 0.41666 ) ) - 0.055, step( 0.0031308, c ) );
    }
    vec3 fromScreen( vec3 c ) {
      return mix( c / 12.92, pow( ( c + 0.055 ) / 1.055, vec3( 2.4 ) ), step( 0.04045, c ) );
    }
    vec3 show( vec3 c, float lift, float sky ) {
      if ( sky > 0.5 ) return toScreen( clamp( colourful( c, lift ), 0.0, 1.0 ) );
      vec3 v = ACES_IN * ( max( colourful( c, GRADE * lift ), 0.0 ) / 0.6 );
      v = ( v * ( v + 0.0245786 ) - 0.000090537 ) / ( v * ( 0.983729 * v + 0.4329510 ) + 0.238081 );
      return toScreen( clamp( ACES_OUT * v, 0.0, 1.0 ) );
    }
    vec3 light( vec3 shown, float sky ) {
      vec3 c = fromScreen( shown );
      if ( sky > 0.5 ) return c; // the sky is painted in finished colours
      vec3 y = clamp( inverse( ACES_OUT ) * c, 0.0, 0.96 ); // above that the curve is flat: about 4 times white
      vec3 a = 0.983729 * y - 1.0;
      vec3 b = 0.4329510 * y - 0.0245786;
      vec3 k = 0.238081 * y + 0.000090537;
      vec3 v = ( -b - sqrt( max( b * b - 4.0 * a * k, 0.0 ) ) ) / ( 2.0 * a );
      return max( colourful( inverse( ACES_IN ) * v * 0.6, 1.0 / GRADE ), 0.0 );
    }`;

  /* Contact shading: 16 looks around a pixel, how much stands above its surface within `reach` metres.
     Haze: 40 steps along the view ray, each asks the sun's own shadow map whether the air there is lit. */
  const AIR = `
    uniform highp sampler2D tShadow;
    uniform mat4 cameraWorld;
    uniform mat4 shadowMatrix;
    uniform vec3 eye;
    uniform vec3 sunDir;
    uniform float hazeOn;
    uniform float reach;
    const float HAZE_RANGE = 46.0;
    float unpackDepth( vec4 v ) {
      return dot( v, vec4( 255.0 / 256.0 / 16777216.0, 255.0 / 256.0 / 65536.0, 255.0 / 256.0 / 256.0, 255.0 / 256.0 ) );
    }
    float lit( vec3 world ) {
      vec3 at = ( shadowMatrix * vec4( world, 1.0 ) ).xyz;
      if ( min( at.x, at.y ) <= 0.0 || max( max( at.x, at.y ), at.z ) >= 1.0 ) return 1.0;
      return step( at.z - 0.001, unpackDepth( texture2D( tShadow, at.xy ) ) );
    }
    vec3 surface( vec3 p ) {
      vec3 r = viewPos( vUv + vec2( texel.x, 0.0 ) ) - p;
      vec3 l = p - viewPos( vUv - vec2( texel.x, 0.0 ) );
      vec3 u = viewPos( vUv + vec2( 0.0, texel.y ) ) - p;
      vec3 d = p - viewPos( vUv - vec2( 0.0, texel.y ) );
      return normalize( cross( abs( r.z ) < abs( l.z ) ? r : l, abs( u.z ) < abs( d.z ) ? u : d ) );
    }
    float contact( vec3 p, float turn ) {
      vec3 n = surface( p );
      float size = min( reach * proj[1][1] / -p.z * 0.5, 0.12 );
      float shade = 0.0;
      for ( int i = 0; i < 16; i ++ ) {
        float a = turn * 6.283 + float( i ) * 2.399963;
        vec2 o = vec2( cos( a ), sin( a ) ) * sqrt( ( float( i ) + 0.5 ) / 16.0 ) * size;
        vec3 d = viewPos( vUv + o * vec2( texel.x / texel.y, 1.0 ) ) - p;
        float far = length( d );
        shade += max( 0.0, dot( n, d ) / ( far + 1e-4 ) - 0.12 ) * smoothstep( reach * 1.6, reach * 0.2, far );
      }
      return clamp( 1.0 - shade / 16.0 * 3.6, 0.0, 1.0 );
    }
    float haze( vec3 p, float jitter ) {
      vec3 ray = ( cameraWorld * vec4( p, 1.0 ) ).xyz - eye;
      float far = length( ray );
      ray /= far;
      float stride = min( far, HAZE_RANGE ) / 40.0;
      float sum = 0.0;
      for ( int i = 0; i < 40; i ++ ) {
        vec3 at = eye + ray * ( float( i ) + jitter ) * stride;
        sum += lit( at ) * exp( -max( at.y, 0.0 ) * 0.16 ) * stride;
      }
      float c = dot( ray, sunDir );
      return sum * 0.075 * ( 0.4816 / pow( 1.5184 - 1.44 * c, 1.5 ) * 0.09 + 0.05 ); // brightest towards the sun
    }
    void main() {
      float d = rawDepth( vUv );
      vec3 p = viewPos( vUv );
      float n = noise( gl_FragCoord.xy );
      float shade = d >= SKY ? 1.0 : contact( p, n );
      float air = hazeOn > 0.5 ? pow( clamp( haze( p, n ) / 8.0, 0.0, 1.0 ), 0.33333 ) : 0.0;
      gl_FragColor = vec4( shade, air, 0.0, 1.0 );
    }`;

  const SMOOTH = `
    uniform sampler2D tMap;
    uniform vec2 dir;
    void main() {
      float z = viewZ( rawDepth( vUv ) );
      vec2 sum = vec2( 0.0 );
      vec2 weight = vec2( 0.0 );
      for ( int i = -4; i <= 4; i ++ ) {
        vec2 at = vUv + dir * texel * float( i ) * 1.25;
        float apart = abs( viewZ( rawDepth( at ) ) - z ) / max( 1.0, -z * 0.1 );
        vec2 w = exp( -float( i * i ) / 10.0 ) * exp( -apart * vec2( 6.0, 0.15 ) );
        sum += texture2D( tMap, at ).rg * w;
        weight += w;
      }
      gl_FragColor = vec4( sum / weight, 0.0, 1.0 );
    }`;

  const BRIGHT = `
    uniform sampler2D tMap;
    uniform float glowFrom;
    void main() {
      float sky = step( SKY, rawDepth( vUv ) );
      vec4 now = texture2D( tMap, vUv );
      vec3 c = min( light( now.rgb, sky ), 3.5 ) * now.a * now.a; // painted lamp light (lighting.js) has its own glow
      float top = max( c.r, max( c.g, c.b ) );
      c *= sky > 0.5 ? 0.02 : smoothstep( glowFrom, glowFrom * 2.2, top );
      gl_FragColor = vec4( sqrt( c / 3.5 ), 1.0 );
    }`;

  const GLOW = `
    varying vec2 vUv;
    uniform sampler2D tMap;
    uniform vec2 texel;
    uniform vec2 dir;
    void main() {
      vec3 sum = vec3( 0.0 );
      float weight = 0.0;
      for ( int i = -6; i <= 6; i ++ ) {
        float w = exp( -float( i * i ) / 14.0 );
        vec3 c = texture2D( tMap, vUv + dir * texel * float( i ) ).rgb;
        sum += c * c * w;
        weight += w;
      }
      gl_FragColor = vec4( sqrt( sum / weight ), 1.0 );
    }`;

  const FINAL = `
    uniform sampler2D tMap;
    uniform sampler2D tAir;
    uniform sampler2D tGlow0;
    uniform sampler2D tGlow1;
    uniform sampler2D tGlow2;
    uniform vec3 sunLight;
    uniform vec2 fogRange;
    uniform float shade;
    uniform float haze;
    uniform float glow;
    uniform float bright;
    uniform float contrast;
    uniform float warm;
    uniform float colour;
    uniform float edge;
    vec3 glowOf( sampler2D map ) { vec3 c = texture2D( map, vUv ).rgb; return c * c; }
    void main() {
      vec3 now = texture2D( tMap, vUv ).rgb;
      float d = rawDepth( vUv );
      float sky = step( SKY, d );
      vec3 was = light( now, sky );
      vec2 air = texture2D( tAir, vUv ).rg;
      vec3 c = was * bright;
      float contact = max( 0.0, 1.0 - ( 1.0 - air.r ) * shade );
      c *= sky > 0.5 ? 1.0 : mix( contact, 1.0, smoothstep( 0.9, 2.5, dot( c, LUMA ) ) * 0.6 );
      c += ( glowOf( tGlow0 ) * 0.5 + glowOf( tGlow1 ) * 0.3 + glowOf( tGlow2 ) * 0.2 ) * 1.925 * glow;
      vec3 beams = 8.0 * air.g * air.g * air.g * sunLight * haze;
      c = sky > 0.5 ? c + beams * 0.35 : c * ( 1.0 - 0.1 * haze * min( 1.0, length( beams ) * 2.0 ) ) + beams;
      float seen = sky > 0.5 ? 1.0 : 1.0 - smoothstep( fogRange.x, fogRange.y, -viewZ( d ) );
      vec3 r = clamp( now + ( show( c, colour, sky ) - show( was, 1.0, sky ) ) * seen, 0.0, 1.0 );
      r = mix( r, r * r * ( 3.0 - 2.0 * r ), contrast );
      r *= 1.0 + warm * vec3( 0.1, 0.015, -0.12 );
      vec2 q = vUv - 0.5;
      r *= 1.0 - dot( q, q ) * edge;
      gl_FragColor = vec4( r + ( noise( gl_FragCoord.xy ) - 0.5 ) / 255.0, 1.0 );
    }`;

  G.EffectsShaders = {
    VERT,
    air: DEPTH + AIR,
    smooth: DEPTH + SMOOTH,
    bright: DEPTH + TONE + BRIGHT,
    glow: GLOW,
    final: DEPTH + TONE + FINAL,
  };
})((window.KQ = window.KQ || {}));
