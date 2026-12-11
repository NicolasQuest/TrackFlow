import {useState} from 'react';

/**
 * Controla el estado abierto/cerrado de un panel desplegable (por ejemplo, un
 * menú móvil).
 *
 * @param initialState Si el panel empieza abierto. Por defecto, `false`.
 * @returns Un objeto con:
 *  - `isOpen`: `true` si el panel está abierto.
 *  - `close`: cierra el panel (útil al pulsar un enlace).
 *  - `toggle`: alterna entre abierto y cerrado (útil para el botón).
 */
export function useDisclosure(initialState = false) {
    const [isOpen, setIsOpen] = useState(initialState);

    const close = () => setIsOpen(false);
    const toggle = () => setIsOpen((prev) => !prev);

    return {isOpen, close, toggle};
}