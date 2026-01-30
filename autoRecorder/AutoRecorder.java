package org.firstinspires.ftc.teamcode.Experimental.HelperClasses;
import static org.firstinspires.ftc.teamcode.Experimental.HelperClasses.RobotController.*;

import android.annotation.SuppressLint;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.pedropathing.geometry.Pose;
import com.qualcomm.robotcore.util.ElapsedTime;
import org.firstinspires.ftc.teamcode.utils.autoRecorder.TimedPoseData;

import java.io.File;
import java.io.IOException;
import java.util.ArrayList;
import java.util.function.BooleanSupplier;



/**
 * IMPORTANT NOTE: This software is intended to be used as an ADDON to the library Pedro Pathing
 * for the robotics competition FTC
 *
 * You can find Pedro Pathing here: https://pedropathing.com/
 *
 * Its made to server as an autonomy routine reorder, taking into account odometry fails and imprefections
 *
 * Its equiped with built in visualiser and code builder in the html files from the project
 *
 * @author FTC 24345 Software Team
 *
 * This Helper Class is the rememberer,
 * made to hold a records file of the autos followed paths and trajectory, to be used in debbuging after
 *
 * */

public class AutoRecorder {
    private ArrayList<TimedPoseData> poses = new ArrayList<>();
    private Pose pose = null;
    private ElapsedTime timer = null;
    private double lastSaveMs = 0;
    private boolean stopped = false;
    private String error_str = "All good!";

    public String getError() {return error_str;}

    public void update() {
        if (!stopped) {
            if (timer == null) { timer = new ElapsedTime(); }
            if (Math.abs(timer.milliseconds() - lastSaveMs) >= 25) {
                lastSaveMs = timer.milliseconds();
                pose = ComplexFollower.instance().getPose();
                TimedPoseData pose_data = new TimedPoseData(pose.getX(), pose.getY(), Math.toDegrees(pose.getHeading()), timer.milliseconds());
                poses.add(pose_data);
            }
        }
        //telemetryInstance.addData("Poses:", poses.toArray().length);
        //telemetryInstance.addData("Error:", error_str);
        //telemetryInstance.addData("Millis:", timer.milliseconds());
        //telemetryInstance.update();
    }

    @SuppressLint("SdCardPath")
    public void save() throws IOException {
        stopped = true;
        ObjectMapper mapper = new ObjectMapper();
            mapper.writerWithDefaultPrettyPrinter() // pretty-print
                    .writeValue(new File("/sdcard/FIRST/paths.json"), poses);
    }
}
