import { Router, type IRouter } from "express";
import healthRouter from "./health";
import emailsRouter from "./emails";
import analyticsRouter from "./analytics";
import reportsRouter from "./reports";
import aiRouter from "./ai";
import outlookRouter from "./outlook";

const router: IRouter = Router();

router.use(healthRouter);
router.use(emailsRouter);
router.use(analyticsRouter);
router.use(reportsRouter);
router.use(aiRouter);
router.use(outlookRouter);

export default router;
