import { Router } from "express";
import { RoleType } from "../../constants/roles.js";
import { checkAuth, checkRoles } from "../../middleware/index.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  getTelegramDestinationsController,
  sendTelegramMessageController,
} from "./controllers/index.js";

const router = Router();

router.get(
  "/destinations",
  checkAuth,
  checkRoles([RoleType.ADMIN]),
  asyncHandler(getTelegramDestinationsController),
);
router.post(
  "/send",
  checkAuth,
  checkRoles([RoleType.ADMIN]),
  asyncHandler(sendTelegramMessageController),
);

export default router;
