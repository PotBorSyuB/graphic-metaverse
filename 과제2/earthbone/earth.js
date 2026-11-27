"use strict";

var canvas;
var gl;

var numTimesToSubdivide = 5;

var index = 0;

var pointsArray = [];
var normalsArray = [];


var near = -10;
var far = 10;
var radius = 1.5;
var theta  = 0.0;
var phi    = 0.0;
var dr = 5.0 * Math.PI/180.0;

var left = -3.0;
var right = 3.0;
var ytop =3.0;
var bottom = -3.0;

var va = vec4(0.0, 0.0, -1.0,1);
var vb = vec4(0.0, 0.942809, 0.333333, 1);
var vc = vec4(-0.816497, -0.471405, 0.333333, 1);
var vd = vec4(0.816497, -0.471405, 0.333333,1);

var lightPosition = vec4(1.0, 1.0, 1.0, 0.0 );
var lightAmbient = vec4(0.2, 0.2, 0.2, 1.0 );
var lightDiffuse = vec4( 1.0, 1.0, 1.0, 1.0 );
var lightSpecular = vec4( 1.0, 1.0, 1.0, 1.0 );

var materialAmbient = vec4( 1.0, 1.0, 1.0, 1.0 );
var materialDiffuse = vec4( 1.0, 1.0, 1.0, 1.0 );
var materialSpecular = vec4( 1.0, 1.0, 1.0, 1.0 );
var materialShininess = 20.0;

var ctm;
var ambientColor, diffuseColor, specularColor;

var modelViewMatrix, projectionMatrix;
var modelViewMatrixLoc, projectionMatrixLoc;

var normalMatrix, normalMatrixLoc;

var lightPositionLoc;
var animationFrameId = null;
var startTime = null;

var eye;
var at = vec3(0.0, 0.0, 0.0);
var up = vec3(0.0, 1.0, 0.0);

var africaCoast = [
    [-17, 15], [-16, 23], [-10, 30], [-6, 36], [3, 37],
    [11, 37], [15, 32], [25, 31], [32, 31], [35, 28],
    [38, 19], [44, 12], [51, 11], [48, 4], [42, -2],
    [40, -12], [35, -20], [32, -28], [27, -34], [19, -35],
    [14, -28], [12, -18], [13, -10], [9, 3], [-3, 5],
    [-8, 4], [-14, 9]
];

var northAmericaCoast = [
    [-168, 65], [-150, 71], [-130, 70], [-110, 72],
    [-80, 73], [-77, 60], [-59, 53], [-66, 45],
    [-78, 34], [-81, 25], [-90, 29], [-97, 26],
    [-91, 18], [-84, 15], [-79, 8], [-89, 14],
    [-105, 20], [-117, 31], [-124, 42], [-126, 51],
    [-139, 59], [-152, 59], [-164, 55]
];

var eurasiaCoast = [
    [-10, 36], [-9, 44], [0, 49], [8, 55], [5, 61],
    [25, 71], [55, 69], [75, 73], [105, 76], [145, 72],
    [175, 69], [190, 66], [177, 62], [160, 55],
    [140, 50], [130, 42], [122, 31], [114, 22],
    [106, 16], [104, 2], [98, 8], [95, 17], [90, 22],
    [80, 16], [77, 8], [72, 20], [66, 25], [56, 26],
    [51, 17], [44, 13], [39, 21], [35, 29], [32, 35],
    [26, 40], [21, 39], [15, 44], [8, 43], [2, 41]
];

var australiaCoast = [
    [113, -22], [120, -17], [130, -12], [137, -13],
    [141, -17], [143, -11], [149, -22], [153, -27],
    [151, -34], [146, -39], [137, -35], [129, -32],
    [120, -35], [114, -32]
];


var southAmericaCoast = [
    [-80, 8], [-72, 12], [-61, 10], [-50, 2],
    [-35, -6], [-39, -15], [-41, -22], [-48, -28],
    [-57, -37], [-64, -42], [-67, -55], [-73, -53],
    [-75, -45], [-72, -32], [-70, -19], [-77, -12],
    [-81, -4], [-79, 3]
];
function isInsideCoast(latDeg, lonDeg, coast) {
    var inside = false;

    for (var i = 0, j = coast.length - 1; i < coast.length; j = i++) {
        var a = coast[j];
        var b = coast[i];

        if ((a[1] > latDeg) !== (b[1] > latDeg)) {
            var coastLon = a[0] + (b[0] - a[0]) *
                           (latDeg - a[1]) / (b[1] - a[1]);

            if (lonDeg < coastLon) {
                inside = !inside;
            }
        }
    }

    return inside;
}

function getElevation(lat, lon) {
    var latDeg = lat * 180 / Math.PI;
    var lonDeg = lon * 180 / Math.PI;

    var eurasiaLon = lonDeg < -170 ? lonDeg + 360 : lonDeg;

    var antarcticaCoastLat = -70 + 5 * Math.cos(lon + 1);
    var isLand =
        isInsideCoast(latDeg, lonDeg, africaCoast) ||
        isInsideCoast(latDeg, lonDeg, southAmericaCoast) ||
        isInsideCoast(latDeg, lonDeg, northAmericaCoast) ||
        isInsideCoast(latDeg, eurasiaLon, eurasiaCoast) ||
        isInsideCoast(latDeg, lonDeg, australiaCoast) ||
        latDeg < antarcticaCoastLat;

    return isLand ? 1 : -1;}
function withElevation(p) {
    var lat = Math.atan2(p[1], Math.hypot(p[0], p[2]));
    var lon = Math.atan2(p[2], p[0]);
    var heightKm = getElevation(lat, lon);
    var r = 1 + heightKm * 200 / 6371;

    return vec4(p[0] * r, p[1] * r, p[2] * r, 1.0);
}

function triangle(a, b, c) {
    var A = withElevation(a);
    var B = withElevation(b);
    var C = withElevation(c);

    pointsArray.push(A, B, C);

    var ab = vec3(B[0] - A[0], B[1] - A[1], B[2] - A[2]);
    var ac = vec3(C[0] - A[0], C[1] - A[1], C[2] - A[2]);

    var normal = normalize(cross(ac, ab));

    for (var i = 0; i < 3; i++) {
        normalsArray.push(normal[0], normal[1], normal[2], 0.0);
    }

    index += 3;
}




function divideTriangle(a, b, c, count) {
    if ( count > 0 ) {

        var ab = mix( a, b, 0.5);
        var ac = mix( a, c, 0.5);
        var bc = mix( b, c, 0.5);

        ab = normalize(ab, true);
        ac = normalize(ac, true);
        bc = normalize(bc, true);

        divideTriangle( a, ab, ac, count - 1 );
        divideTriangle( ab, b, bc, count - 1 );
        divideTriangle( bc, c, ac, count - 1 );
        divideTriangle( ab, bc, ac, count - 1 );
    }
    else {
        triangle( a, b, c );
    }
}


function tetrahedron(a, b, c, d, n) {
    divideTriangle(a, b, c, n);
    divideTriangle(d, c, b, n);
    divideTriangle(a, d, b, n);
    divideTriangle(a, c, d, n);
}

window.onload = function init() {

    canvas = document.getElementById( "gl-canvas" );

    gl = WebGLUtils.setupWebGL( canvas );
    if ( !gl ) { alert( "WebGL isn't available" ); }

    gl.viewport( 0, 0, canvas.width, canvas.height );
    gl.clearColor( 1.0, 1.0, 1.0, 1.0 );

    gl.enable(gl.DEPTH_TEST);

    //
    //  Load shaders and initialize attribute buffers
    //
    var program = initShaders( gl, "vertex-shader", "fragment-shader" );
    gl.useProgram( program );


    var ambientProduct = mult(lightAmbient, materialAmbient);
    var diffuseProduct = mult(lightDiffuse, materialDiffuse);
    var specularProduct = mult(lightSpecular, materialSpecular);


    tetrahedron(va, vb, vc, vd, numTimesToSubdivide);

    var nBuffer = gl.createBuffer();
    gl.bindBuffer( gl.ARRAY_BUFFER, nBuffer);
    gl.bufferData( gl.ARRAY_BUFFER, flatten(normalsArray), gl.STATIC_DRAW );

    var vNormal = gl.getAttribLocation( program, "vNormal" );
    gl.vertexAttribPointer( vNormal, 4, gl.FLOAT, false, 0, 0 );
    gl.enableVertexAttribArray( vNormal);

    var vBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, vBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, flatten(pointsArray), gl.STATIC_DRAW);

    var vPosition = gl.getAttribLocation( program, "vPosition");
    gl.vertexAttribPointer(vPosition, 4, gl.FLOAT, false, 0, 0);
    gl.enableVertexAttribArray(vPosition);

    modelViewMatrixLoc = gl.getUniformLocation( program, "modelViewMatrix" );
    projectionMatrixLoc = gl.getUniformLocation( program, "projectionMatrix" );
    normalMatrixLoc = gl.getUniformLocation( program, "normalMatrix" );

    document.getElementById("Button0").onclick = function(){radius *= 2.0;};
    document.getElementById("Button1").onclick = function(){radius *= 0.5;};
    document.getElementById("Button2").onclick = function(){theta += dr;};
    document.getElementById("Button3").onclick = function(){theta -= dr;};
    document.getElementById("Button4").onclick = function(){phi += dr;};
    document.getElementById("Button5").onclick = function(){phi -= dr;};

    document.getElementById("Button6").onclick = function(){
        numTimesToSubdivide++;
        index = 0;
        pointsArray = [];
        normalsArray = [];
        init();
    };
    document.getElementById("Button7").onclick = function(){
        if(numTimesToSubdivide) numTimesToSubdivide--;
        index = 0;
        pointsArray = [];
        normalsArray = [];
        init();
    };


    gl.uniform4fv( gl.getUniformLocation(program,
       "ambientProduct"),flatten(ambientProduct) );
    gl.uniform4fv( gl.getUniformLocation(program,
       "diffuseProduct"),flatten(diffuseProduct) );
    gl.uniform4fv(gl.getUniformLocation(program, "specularProduct"),
        flatten(specularProduct));

    lightPositionLoc = gl.getUniformLocation(program, "lightPosition");
    gl.uniform1f(gl.getUniformLocation(program, "shininess"), materialShininess);

    if (animationFrameId !== null) {
        window.cancelAnimationFrame(animationFrameId);
    }
    animationFrameId = window.requestAnimationFrame(render);
}

function render(timestamp) {
    if (startTime === null) {
        startTime = timestamp;
    }
    var seconds = (timestamp - startTime) / 1000;

    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

    eye = vec3(
        radius * Math.sin(theta) * Math.cos(phi),
        radius * Math.sin(theta) * Math.sin(phi),
        radius * Math.cos(theta)
    );

    var view = lookAt(eye, at, up);
    var spin = rotate(-70 + 18 * seconds, vec3(0, 1, 0));

    modelViewMatrix = mult(view, spin);
    projectionMatrix = ortho(left, right, bottom, ytop, near, far);

    normalMatrix = new Float32Array([
        modelViewMatrix[0][0], modelViewMatrix[1][0], modelViewMatrix[2][0],
        modelViewMatrix[0][1], modelViewMatrix[1][1], modelViewMatrix[2][1],
        modelViewMatrix[0][2], modelViewMatrix[1][2], modelViewMatrix[2][2]
    ]);

    var lightX = 0.9 * Math.sin(seconds * 0.6);
    gl.uniform4fv(lightPositionLoc, flatten(vec4(lightX, 0.6, 1.0, 0.0)));

    gl.uniformMatrix4fv(modelViewMatrixLoc, false, flatten(modelViewMatrix));
    gl.uniformMatrix4fv(projectionMatrixLoc, false, flatten(projectionMatrix));
    gl.uniformMatrix3fv(normalMatrixLoc, false, normalMatrix);

    gl.drawArrays(gl.TRIANGLES, 0, index);
    animationFrameId = window.requestAnimationFrame(render);
}
