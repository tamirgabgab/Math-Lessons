import type { Subject } from "../physics/core";
import { ENERGY, MORE } from "./energy";
import { FORCES } from "./forces";
import { KINEMATICS } from "./kinematics";

export const MECHANICS: Subject[] = [...KINEMATICS, ...FORCES, ...ENERGY, ...MORE];
