// Aire: la niebla deja de ser un color plano. Se posa abajo, se enciende hacia el sol y se enfría al lado contrario.
// Vive dentro de los trozos de sombreador de three, así que la llevan todos los materiales sin tocar ninguno.
import * as THREE from 'three';

export function patchAir(sun) {
  const C = THREE.ShaderChunk; if (C.fog_fragment.includes('AIRE')) return; const v = `vec3(${[sun.x, sun.y, sun.z].map((n) => n.toFixed(5)).join(',')})`;
  C.fog_pars_vertex = C.fog_pars_vertex.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogV;');
  C.fog_vertex = C.fog_vertex.replace('vFogDepth = - mvPosition.z;', 'vFogDepth = - mvPosition.z; vFogV = mvPosition.xyz * mat3( viewMatrix );'); // por la izquierda: la vista solo gira, su traspuesta es su inversa
  C.fog_pars_fragment = C.fog_pars_fragment.replace('varying float vFogDepth;', 'varying float vFogDepth; varying vec3 vFogV;');
  C.fog_fragment = C.fog_fragment.replace('float fogFactor = 1.0 - exp( - fogDensity * fogDensity * vFogDepth * vFogDepth );', `// AIRE
    float aD = length( vFogV ), aK = fogDensity * aD * ( .72 + .55 * exp( - max( vFogV.y, 0. ) * .09 ) ), fogFactor = 1.0 - exp( - aK * aK );`)
    .replace('mix( gl_FragColor.rgb, fogColor, fogFactor )', `mix( gl_FragColor.rgb, aire( vFogV / max( aD, .001 ) ), fogFactor )`);
  // cuánto sol hay lo dice el propio color de la niebla: cálido de día, gris con nubes y azul de noche
  C.fog_pars_fragment = C.fog_pars_fragment.replace('#ifdef FOG_EXP2', `vec3 aire( vec3 d ) { float w = clamp( ( fogColor.r - fogColor.b ) * 4., 0., 1. ), s = dot( d, ${v} ), g = pow( max( s, 0. ), 6. ); return fogColor * mix( vec3( 1. ), mix( vec3( .74, .92, 1.22 ), vec3( 1.12, 1., .84 ), smoothstep( -.7, .6, s ) ), w ) + vec3( .85, .46, .17 ) * g * w * .55; }
	#ifdef FOG_EXP2`);
}

// Afinado de contornos para el último pase: realza el detalle sin halos ni ruido en lo que ya contrasta
export const NITIDO = `vec3 nitido( sampler2D t, vec2 u, vec3 c, float k ) { vec2 p = 1. / vec2( textureSize( t, 0 ) ); vec3 a = texture2D( t, u + vec2( p.x, 0. ) ).rgb, b = texture2D( t, u - vec2( p.x, 0. ) ).rgb, d = texture2D( t, u + vec2( 0., p.y ) ).rgb, e = texture2D( t, u - vec2( 0., p.y ) ).rgb, lo = min( c, min( min( a, b ), min( d, e ) ) ), hi = max( c, max( max( a, b ), max( d, e ) ) ); float w = sqrt( clamp( min( lo.g, 1. - hi.g ) / max( hi.g, .01 ), 0., 1. ) ) * k; return clamp( ( c - ( a + b + d + e ) * w * .25 ) / ( 1. - w ), 0., 1. ); }`;
