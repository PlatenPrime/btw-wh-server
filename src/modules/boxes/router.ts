import { Router } from "express";
import { RoleType } from "../../constants/roles.js";
import { checkAuth, checkRoles } from "../../middleware/index.js";
import { asyncHandler } from "../../utils/asyncHandler.js";
import {
  createBoxController,
  deleteBoxByIdController,
  getAllBoxesController,
  getBoxByBarcodeController,
  getBoxByIdController,
  getBoxesByArtikulController,
  getBoxesController,
  updateBoxByIdController,
} from "./controllers/index.js";

const router = Router();

router.get("/", checkAuth, checkRoles([RoleType.USER]), asyncHandler(getBoxesController));
router.get("/all", checkAuth, checkRoles([RoleType.USER]), asyncHandler(getAllBoxesController));
router.get("/id/:id", checkAuth, checkRoles([RoleType.USER]), asyncHandler(getBoxByIdController));
router.get(
  "/bar/:barcode",
  checkAuth,
  checkRoles([RoleType.USER]),
  asyncHandler(getBoxByBarcodeController),
);
router.get(
  "/artikul/:artikul",
  checkAuth,
  checkRoles([RoleType.USER]),
  asyncHandler(getBoxesByArtikulController),
);
router.post("/", checkAuth, checkRoles([RoleType.EDITOR]), asyncHandler(createBoxController));
router.patch(
  "/id/:id",
  checkAuth,
  checkRoles([RoleType.EDITOR]),
  asyncHandler(updateBoxByIdController),
);
router.delete(
  "/id/:id",
  checkAuth,
  checkRoles([RoleType.ADMIN]),
  asyncHandler(deleteBoxByIdController),
);

export default router;
