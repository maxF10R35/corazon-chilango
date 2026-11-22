"""Usuarios sembrados y ayudas para recorrer la demo por la API en las pruebas."""

CARMEN, LUIS, ROSA, FRANK, CHELO = (
    {"X-Demo-User": i} for i in ("P-0012", "P-0007", "P-0021", "P-0031", "P-0044")
)
LUCIA, ANA, MARCO, ROBERTO, ELENA = ({"X-Demo-User": i} for i in ("F-LUCIA", "F-ANA", "F-MARCO", "F-ROBERTO", "F-ELENA"))
SALVADOR, TONO, COORD, DEMO = ({"X-Demo-User": i} for i in ("F-SALVADOR", "F-TONO", "C-COY01", "DEMO"))
FER = {"nombre_pila": "Fer", "parentesco": "nieta", "telefono": "+52 55 0000 0403", "correo": "fer@ejemplo.com"}


def iniciar(cliente, quien):
    return cliente.post("/sesiones/iniciar", headers=quien).json()


def platicar(cliente, quien, *frases, terminar=True):
    sesion = iniciar(cliente, quien)
    respuestas = [
        cliente.post(f"/sesiones/{sesion['sesion_id']}/turno", json={"texto": f}, headers=quien).json() for f in frases
    ]
    if terminar:
        cliente.post(f"/sesiones/{sesion['sesion_id']}/terminar", headers=quien)
    return respuestas


def alertas(cliente, quien):
    return cliente.get("/alertas", headers=quien).json()["alertas"]


def adelantar(cliente, horas):
    cliente.post("/demo/reloj", json={"horas": horas}, headers=DEMO)
